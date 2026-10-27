/** 端末（ブラウザ）ごとの Web Push 購読。endpoint が端末を表す */
export interface PushSubscription {
  readonly id: string;
  readonly roomId: string;
  readonly userId: string;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

/**
 * 配信先として許可する Push サービス（Chrome/Edge 系・Firefox・Safari・旧 Edge）。
 * endpoint はクライアントから受け取るため、任意の URL にサーバーからリクエストしないよう制限する。
 */
const ALLOWED_PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com"];
const ALLOWED_PUSH_HOST_SUFFIXES = [".push.apple.com", ".notify.windows.com"];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return (
    ALLOWED_PUSH_HOSTS.includes(host) ||
    ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  );
}

export interface CreatePushSubscriptionParams {
  readonly id: string;
  readonly roomId: string;
  readonly userId: string;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

/** 許可されていない endpoint なら undefined */
export function createPushSubscription(
  params: CreatePushSubscriptionParams,
): PushSubscription | undefined {
  if (!isAllowedPushEndpoint(params.endpoint)) return undefined;
  return { ...params };
}
