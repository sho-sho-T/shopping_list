import { useSyncExternalStore } from "react";

import { canPromptInstall, promptInstall, subscribeInstallPrompt } from "~/public/lib/pwa";

/**
 * ブラウザが PWA のインストールを提案できるとき（Android Chrome など）に、
 * アプリ内のボタンからインストールダイアログを出せるようにする。
 * iOS Safari はこのイベントに対応していないため、available は常に false になる。
 */
export function useInstallPrompt(): { available: boolean; prompt: () => Promise<void> } {
  const available = useSyncExternalStore(subscribeInstallPrompt, canPromptInstall, () => false);
  return { available, prompt: promptInstall };
}
