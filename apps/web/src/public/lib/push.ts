import {
  removePushSubscription,
  savePushSubscription,
} from "~/server/features/notification/notification";

/**
 * - unsupported: このブラウザ（または開発サーバー）では使えない
 * - needs-install: iPhone/iPad の Safari。ホーム画面に追加したアプリからなら使える
 * - denied: 通知がブロックされている（ブラウザ・端末の設定でしか戻せない）
 */
export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPadOS の Safari は Mac として振る舞う
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isPushSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** Service Worker は本番ビルドでのみ登録している（pwa.ts）。未登録なら通知は使えない */
async function getRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  return navigator.serviceWorker.getRegistration("/");
}

function decodeKey(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function sameKey(subscription: PushSubscription, publicKey: string): boolean {
  const current = subscription.options.applicationServerKey;
  if (!current) return false;
  const a = new Uint8Array(current);
  const b = decodeKey(publicKey);
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

async function saveToServer(subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error("Invalid push subscription");
  await savePushSubscription({
    data: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
  });
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return isIos() && !isStandalone() ? "needs-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const registration = await getRegistration();
  if (!registration) return "unsupported";
  if (Notification.permission !== "granted") return "off";
  return (await registration.pushManager.getSubscription()) ? "on" : "off";
}

/** 許可を求めて購読し、サーバーに登録する。iOS では必ずボタン操作の中から呼ぶこと */
export async function enablePush(publicKey: string): Promise<PushState> {
  const registration = await getRegistration();
  if (!registration) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "denied";
  if (permission !== "granted") return "off";

  let subscription = await registration.pushManager.getSubscription();
  // サーバーの鍵が変わっていたら、古い鍵の購読では届かないので作り直す
  if (subscription && !sameKey(subscription, publicKey)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeKey(publicKey),
  });
  await saveToServer(subscription);
  return "on";
}

export async function disablePush(): Promise<PushState> {
  const subscription = await (await getRegistration())?.pushManager.getSubscription();
  if (subscription) {
    await removePushSubscription({ data: { endpoint: subscription.endpoint } });
    await subscription.unsubscribe();
  }
  return "off";
}

/**
 * アプリを開いたときに、この端末の購読をサーバーに登録し直す。
 * ブラウザが購読を更新した場合や、同じ端末で別のユーザーに切り替えた場合に追従する。
 */
export async function syncPushSubscription(publicKey: string): Promise<void> {
  if (!isPushSupported() || Notification.permission !== "granted") return;
  const subscription = await (await getRegistration())?.pushManager.getSubscription();
  if (!subscription) return;
  if (sameKey(subscription, publicKey)) {
    await saveToServer(subscription);
  } else {
    await enablePush(publicKey);
  }
}

/** アプリアイコンのバッジに買うものの件数を出す。対応していない環境では何もしない */
export function setAppBadge(count: number): void {
  if (!("setAppBadge" in navigator)) return;
  const request = count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge();
  request.catch(() => {
    // 通知が許可されていない iOS などでは失敗する。表示できなくても困らない
  });
}
