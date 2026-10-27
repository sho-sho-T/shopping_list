import { describe, expect, it } from "vitest";

import {
  WebPushSender,
  base64UrlDecode,
  base64UrlEncode,
  createVapidJwt,
  encryptPayload,
} from "./web-push";

const encoder = new TextEncoder();

async function generateEcKeys(usage: "ECDH" | "ECDSA") {
  return (await crypto.subtle.generateKey(
    { name: usage, namedCurve: "P-256" },
    true,
    usage === "ECDH" ? ["deriveBits"] : ["sign", "verify"],
  )) as CryptoKeyPair;
}

async function rawPublicKey(key: CryptoKey) {
  return new Uint8Array((await crypto.subtle.exportKey("raw", key)) as ArrayBuffer);
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: string | Uint8Array, length: number) {
  const key = await crypto.subtle.importKey("raw", ikm as BufferSource, "HKDF", false, [
    "deriveBits",
  ]);
  const infoBytes = typeof info === "string" ? encoder.encode(info) : info;
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: salt as BufferSource,
        info: infoBytes as BufferSource,
      },
      key,
      length * 8,
    ),
  );
}

/** ブラウザ側（RFC 8291 の受信者）として復号する */
async function decryptAsBrowser(body: Uint8Array, uaKeys: CryptoKeyPair, authSecret: Uint8Array) {
  const salt = body.slice(0, 16);
  const recordSize = new DataView(body.buffer, body.byteOffset).getUint32(16);
  const idLength = body[20]!;
  const asPublic = body.slice(21, 21 + idLength);
  const ciphertext = body.slice(21 + idLength);

  const asKey = await crypto.subtle.importKey(
    "raw",
    asPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, uaKeys.privateKey, 256),
  );
  const uaPublic = await rawPublicKey(uaKeys.publicKey);
  const keyInfo = new Uint8Array([...encoder.encode("WebPush: info\0"), ...uaPublic, ...asPublic]);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, "Content-Encoding: aes128gcm\0", 16);
  const nonce = await hkdf(salt, ikm, "Content-Encoding: nonce\0", 12);
  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const record = new Uint8Array(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, aesKey, ciphertext),
  );
  return { recordSize, idLength, record };
}

async function createBrowserSubscription() {
  const uaKeys = await generateEcKeys("ECDH");
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  return {
    uaKeys,
    authSecret,
    target: {
      endpoint: "https://fcm.googleapis.com/fcm/send/device",
      p256dh: base64UrlEncode(await rawPublicKey(uaKeys.publicKey)),
      auth: base64UrlEncode(authSecret),
    },
  };
}

async function createVapidKeys() {
  const pair = await generateEcKeys("ECDSA");
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return {
    pair,
    keys: {
      publicKey: base64UrlEncode(await rawPublicKey(pair.publicKey)),
      privateKey: jwk.d!,
      subject: "mailto:admin@example.com",
    },
  };
}

describe("base64url", () => {
  it("round-trips bytes without padding", () => {
    const bytes = new Uint8Array([0, 251, 255, 62, 63, 1]);
    const encoded = base64UrlEncode(bytes);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(base64UrlDecode(encoded)).toEqual(bytes);
  });
});

describe("encryptPayload", () => {
  it("matches the RFC 8291 Appendix A test vector", async () => {
    const asPublic = base64UrlDecode(
      "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
    );
    const privateKey = await crypto.subtle.importKey(
      "jwk",
      {
        kty: "EC",
        crv: "P-256",
        d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
        x: base64UrlEncode(asPublic.slice(1, 33)),
        y: base64UrlEncode(asPublic.slice(33)),
      },
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    );
    const publicKey = await crypto.subtle.importKey(
      "raw",
      asPublic,
      { name: "ECDH", namedCurve: "P-256" },
      true,
      [],
    );

    const body = await encryptPayload(
      encoder.encode("When I grow up, I want to be a watermelon"),
      {
        p256dh:
          "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
        auth: "BTBZMqHH6r4Tts7J_aSIgg",
      },
      { salt: base64UrlDecode("DGv6ra1nlYgDCS1FRnbzlw"), keyPair: { privateKey, publicKey } },
    );

    expect(base64UrlEncode(body)).toBe(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    );
  });

  it("produces an aes128gcm body that the browser can decrypt", async () => {
    const { uaKeys, authSecret, target } = await createBrowserSubscription();
    const payload = JSON.stringify({ title: "kauka", body: "「牛乳」を追加しました" });

    const body = await encryptPayload(encoder.encode(payload), target);
    const { recordSize, idLength, record } = await decryptAsBrowser(body, uaKeys, authSecret);

    expect(recordSize).toBe(4096);
    expect(idLength).toBe(65);
    expect(record.at(-1)).toBe(2);
    expect(new TextDecoder().decode(record.slice(0, -1))).toBe(payload);
  });

  it("uses a fresh salt and sender key every time", async () => {
    const { target } = await createBrowserSubscription();
    const a = await encryptPayload(encoder.encode("x"), target);
    const b = await encryptPayload(encoder.encode("x"), target);
    expect(a.slice(0, 86)).not.toEqual(b.slice(0, 86));
  });

  it("rejects payloads that do not fit in one record", async () => {
    const { target } = await createBrowserSubscription();
    await expect(encryptPayload(new Uint8Array(4096), target)).rejects.toThrow("too large");
  });
});

describe("createVapidJwt", () => {
  it("signs the audience, expiry and subject with the VAPID key", async () => {
    const { pair, keys } = await createVapidKeys();
    const jwt = await createVapidJwt(keys, "https://fcm.googleapis.com", 1_800_000_000);
    const [header, claims, signature] = jwt.split(".");

    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(header!)))).toEqual({
      typ: "JWT",
      alg: "ES256",
    });
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(claims!)))).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: 1_800_000_000,
      sub: "mailto:admin@example.com",
    });
    const valid = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pair.publicKey,
      base64UrlDecode(signature!),
      encoder.encode(`${header}.${claims}`),
    );
    expect(valid).toBe(true);
  });
});

describe("WebPushSender", () => {
  it("posts the encrypted payload with VAPID headers and reuses the JWT", async () => {
    const { keys } = await createVapidKeys();
    const { uaKeys, authSecret, target } = await createBrowserSubscription();
    const requests: { url: string; init: RequestInit }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      requests.push({ url, init });
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const sender = new WebPushSender(keys, fetchFn);

    expect(await sender.send(target, "hello", { ttl: 600, urgency: "high" })).toEqual({ ok: true });
    await sender.send(target, "again", { ttl: 600 });

    const headers = requests[0]!.init.headers as Record<string, string>;
    expect(requests[0]!.url).toBe(target.endpoint);
    expect(headers["Content-Encoding"]).toBe("aes128gcm");
    expect(headers.TTL).toBe("600");
    expect(headers.Urgency).toBe("high");
    expect(headers.Authorization).toMatch(new RegExp(`^vapid t=.+, k=${keys.publicKey}$`));
    expect((requests[1]!.init.headers as Record<string, string>).Authorization).toBe(
      headers.Authorization,
    );
    const { record } = await decryptAsBrowser(
      requests[0]!.init.body as Uint8Array,
      uaKeys,
      authSecret,
    );
    expect(new TextDecoder().decode(record.slice(0, -1))).toBe("hello");
  });

  it("reports expired subscriptions as gone", async () => {
    const { keys } = await createVapidKeys();
    const { target } = await createBrowserSubscription();
    const respond = (status: number) =>
      (async () => new Response(null, { status })) as unknown as typeof fetch;

    expect(await new WebPushSender(keys, respond(410)).send(target, "x", { ttl: 60 })).toEqual({
      ok: false,
      gone: true,
      status: 410,
    });
    expect(await new WebPushSender(keys, respond(429)).send(target, "x", { ttl: 60 })).toEqual({
      ok: false,
      gone: false,
      status: 429,
    });
  });
});
