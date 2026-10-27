import type { AppEnv } from "../platform/cloudflare.server";
import type { VapidKeys } from "./web-push";

/** 3つとも設定されているときだけ通知機能を有効にする */
export function getVapidKeys(env: AppEnv): VapidKeys | null {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return null;
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT,
  };
}
