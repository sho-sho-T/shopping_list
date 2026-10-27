// Web Push の送信（VAPID: RFC 8292 / 暗号化: RFC 8291 aes128gcm）。
// Node の crypto に依存する web-push パッケージは Workers で動かないため、WebCrypto だけで実装する。

export interface VapidKeys {
  /** 非圧縮形式の P-256 公開鍵（65 bytes）の base64url。クライアントの applicationServerKey と同じ値 */
  publicKey: string;
  /** P-256 秘密鍵 d（32 bytes）の base64url */
  privateKey: string;
  /** Push サービスが連絡に使う `mailto:` または `https:` の URL */
  subject: string;
}

export interface PushTarget {
  endpoint: string;
  /** ブラウザの公開鍵（65 bytes）の base64url */
  p256dh: string;
  /** 認証用シークレット（16 bytes）の base64url */
  auth: string;
}

export interface PushOptions {
  /** Push サービスが端末に届けられるまで保持する秒数 */
  ttl: number;
  urgency?: "very-low" | "low" | "normal" | "high";
  /** 同じ topic の未配達メッセージは新しいもので置き換えられる */
  topic?: string;
}

export type PushResult =
  | { ok: true }
  /** 購読が失効している（404/410）。購読情報を削除すべき */
  | { ok: false; gone: true; status: number }
  | { ok: false; gone: false; status: number };

const encoder = new TextEncoder();
const RECORD_SIZE = 4096;
/** VAPID の JWT は最大 24 時間有効。余裕を持って 12 時間にし、残り 1 時間を切ったら作り直す */
const JWT_LIFETIME_SEC = 12 * 60 * 60;
const JWT_REFRESH_MARGIN_SEC = 60 * 60;

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

/**
 * RFC 8291 の aes128gcm で1レコードに暗号化する。
 * 戻り値はヘッダー（salt・レコードサイズ・送信側公開鍵）付きのリクエストボディ。
 */
export async function encryptPayload(
  plaintext: Uint8Array<ArrayBuffer>,
  target: Pick<PushTarget, "p256dh" | "auth">,
  // テストで固定値を渡せるようにしている
  random: { salt?: Uint8Array<ArrayBuffer>; keyPair?: CryptoKeyPair } = {},
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = base64UrlDecode(target.p256dh);
  const authSecret = base64UrlDecode(target.auth);
  const salt = random.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const asKeys =
    random.keyPair ??
    ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ])) as CryptoKeyPair);
  const asPublic = new Uint8Array(
    (await crypto.subtle.exportKey("raw", asKeys.publicKey)) as ArrayBuffer,
  );

  const uaKey = await crypto.subtle.importKey(
    "raw",
    uaPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asKeys.privateKey, 256),
  );

  const keyInfo = concat(encoder.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, encoder.encode("Content-Encoding: nonce\0"), 12);

  // 末尾の 0x02 は「最後のレコード」を表す区切り
  const record = concat(plaintext, new Uint8Array([2]));
  if (record.length + 16 > RECORD_SIZE) throw new Error("Push payload is too large");
  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, record),
  );

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, ciphertext);
}

async function importVapidPrivateKey(keys: VapidKeys): Promise<CryptoKey> {
  const publicKey = base64UrlDecode(keys.publicKey);
  if (publicKey.length !== 65 || publicKey[0] !== 4) {
    throw new Error("VAPID public key must be an uncompressed P-256 point");
  }
  return crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      d: keys.privateKey,
      x: base64UrlEncode(publicKey.slice(1, 33)),
      y: base64UrlEncode(publicKey.slice(33, 65)),
      ext: false,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
}

export async function createVapidJwt(
  keys: VapidKeys,
  audience: string,
  expiresAt: number,
): Promise<string> {
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = base64UrlEncode(
    encoder.encode(JSON.stringify({ aud: audience, exp: expiresAt, sub: keys.subject })),
  );
  const unsigned = `${header}.${claims}`;
  // WebCrypto の ECDSA 署名は JWS と同じ r||s（64 bytes）形式
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    await importVapidPrivateKey(keys),
    encoder.encode(unsigned),
  );
  return `${unsigned}.${base64UrlEncode(new Uint8Array(signature))}`;
}

/**
 * VAPID の JWT を Push サービス（origin）ごとに使い回し、送信のたびの署名を省く。
 * Durable Object のインスタンスが生きている間だけ保持する。
 */
export class WebPushSender {
  private readonly jwtCache = new Map<string, { jwt: string; expiresAt: number }>();

  constructor(
    private readonly keys: VapidKeys,
    // Workers の fetch は this が globalThis でないと Illegal invocation になるため、そのまま保持せず包む
    private readonly fetchFn: typeof fetch = (input, init) => fetch(input, init),
    private readonly now: () => number = Date.now,
  ) {}

  private async authorization(endpoint: string): Promise<string> {
    const audience = new URL(endpoint).origin;
    const nowSec = Math.floor(this.now() / 1000);
    let cached = this.jwtCache.get(audience);
    if (!cached || cached.expiresAt - JWT_REFRESH_MARGIN_SEC <= nowSec) {
      const expiresAt = nowSec + JWT_LIFETIME_SEC;
      cached = { jwt: await createVapidJwt(this.keys, audience, expiresAt), expiresAt };
      this.jwtCache.set(audience, cached);
    }
    return `vapid t=${cached.jwt}, k=${this.keys.publicKey}`;
  }

  async send(target: PushTarget, payload: string, options: PushOptions): Promise<PushResult> {
    const body = await encryptPayload(encoder.encode(payload), target);
    const headers: Record<string, string> = {
      Authorization: await this.authorization(target.endpoint),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(options.ttl),
    };
    if (options.urgency) headers.Urgency = options.urgency;
    if (options.topic) headers.Topic = options.topic;

    const response = await this.fetchFn(target.endpoint, { method: "POST", headers, body });
    if (response.ok) return { ok: true };
    const gone = response.status === 404 || response.status === 410;
    return { ok: false, gone, status: response.status };
  }
}
