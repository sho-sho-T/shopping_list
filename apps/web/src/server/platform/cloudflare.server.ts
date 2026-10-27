import type {
  D1Database,
  DurableObjectNamespace,
  ExecutionContext,
} from "@cloudflare/workers-types";

export interface AppEnv {
  DB: D1Database;
  ROOM_HUB: DurableObjectNamespace;
  /** Web Push（VAPID）。未設定なら通知機能は無効 */
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}

export interface AppServerContext {
  cloudflare: {
    env: AppEnv;
    ctx: ExecutionContext;
  };
}

export function getCloudflareEnv(context: unknown): AppEnv {
  const env = (context as AppServerContext | undefined)?.cloudflare?.env;
  if (!env?.DB) {
    throw new Error("Cloudflare D1 binding is not available in the server context.");
  }
  if (!env.ROOM_HUB) {
    throw new Error("Cloudflare ROOM_HUB binding is not available in the server context.");
  }
  return {
    DB: env.DB,
    ROOM_HUB: env.ROOM_HUB,
    VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: env.VAPID_SUBJECT,
  };
}
