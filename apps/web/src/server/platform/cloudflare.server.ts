import type {
  D1Database,
  DurableObjectNamespace,
  ExecutionContext,
} from "@cloudflare/workers-types";

export interface AppEnv {
  DB: D1Database;
  ROOM_HUB: DurableObjectNamespace;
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
  return { DB: env.DB, ROOM_HUB: env.ROOM_HUB };
}
