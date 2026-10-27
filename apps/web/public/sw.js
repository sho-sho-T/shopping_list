// kauka の Service Worker
//
// - 画面（HTML）は常にネットワークから取得する。ログイン状態やリストの内容を
//   古いまま表示しないため、キャッシュはオフライン時の案内ページにだけ使う
// - ビルド成果物（/assets/ 配下、ファイル名にハッシュ付き）は一度取得したら使い回す
// - アイコンなどの静的ファイルはキャッシュを返しつつ裏で更新する
// - API・サーバー関数・WebSocket には関与しない
// - プッシュ通知を表示し、アプリアイコンのバッジ（買うものの件数）を更新する

const VERSION = "v1";
const STATIC_CACHE = `kauka-static-${VERSION}`;
const ASSET_CACHE = `kauka-assets-${VERSION}`;
// Cloudflare の静的アセットは /offline.html を /offline へリダイレクトするため、拡張子なしで参照する
const OFFLINE_URL = "/offline";

const PRECACHE_URLS = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/apple-touch-icon.png",
  "/brand/kauka-mark.png",
];

/**
 * リダイレクトを経たレスポンスはナビゲーションに返せない（ERR_FAILED になる）ため、
 * 中身だけを詰め直してから保存する
 */
async function cleanResponse(response) {
  if (!response.redirected) return response;
  return new Response(await response.blob(), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

async function precache() {
  const cache = await caches.open(STATIC_CACHE);
  await Promise.all(
    PRECACHE_URLS.map(async (url) => {
      const response = await fetch(url, { cache: "reload" });
      if (!response.ok) throw new Error(`precache failed: ${url}`);
      await cache.put(url, await cleanResponse(response));
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("kauka-") && ![STATIC_CACHE, ASSET_CACHE].includes(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached ?? network;
}

async function networkWithOfflineFallback(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(STATIC_CACHE);
    return (await cache.match(OFFLINE_URL)) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkWithOfflineFallback(request));
    return;
  }
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname === "/favicon.ico" ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

// --- プッシュ通知
//
// payload: { title, body, url, badge, tag? }（server/realtime/room-activity.ts の NotificationPayload）
// 届いた Push は必ず通知として表示する（表示しないと、ブラウザが購読を止めることがある）

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() ?? {};
  } catch {
    // 形式が違っても、何か届いたことだけは知らせる
  }
  const title = payload.title || "kauka";
  const options = {
    body: payload.body || "買い物リストが更新されました",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    lang: "ja",
    data: { url: payload.url || "/" },
    ...(payload.tag ? { tag: payload.tag, renotify: true } : {}),
  };

  const tasks = [self.registration.showNotification(title, options)];
  if (typeof payload.badge === "number" && "setAppBadge" in self.navigator) {
    tasks.push(
      (payload.badge > 0
        ? self.navigator.setAppBadge(payload.badge)
        : self.navigator.clearAppBadge()
      ).catch(() => {}),
    );
  }
  event.waitUntil(Promise.all(tasks));
});

// 通知をタップしたら、開いているアプリがあれば前面に出し、なければ開く
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const client = clients.find((c) => new URL(c.url).origin === self.location.origin);
      // 開いている画面はリアルタイム同期で最新になっているので、前面に出すだけでよい
      return client ? client.focus() : self.clients.openWindow(url);
    }),
  );
});
