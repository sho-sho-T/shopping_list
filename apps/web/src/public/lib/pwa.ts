interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
let initialized = false;

function registerServiceWorker() {
  navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
    // 登録できなくてもオンラインでは普通に使える
  });
}

function notify() {
  for (const listener of listeners) listener();
}

/**
 * Service Worker を登録し、インストール提案イベントを捕まえておく。
 * beforeinstallprompt はページ読み込み直後に一度だけ届くため、
 * 設定画面を開く前でも受け取れるよう、ルートで一度だけ呼ぶ。
 */
export function initPwa(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });

  // 開発サーバーでは Vite のモジュールをキャッシュしてしまうため登録しない
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    // 初回表示の通信と競合しないよう、読み込み完了後に登録する
    if (document.readyState === "complete") registerServiceWorker();
    else window.addEventListener("load", registerServiceWorker, { once: true });
  }
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function canPromptInstall(): boolean {
  return deferredPrompt !== null;
}

export async function promptInstall(): Promise<void> {
  if (!deferredPrompt) return;
  const event = deferredPrompt;
  deferredPrompt = null;
  notify();
  await event.prompt();
  await event.userChoice;
}
