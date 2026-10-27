declare module "cloudflare:workers" {
  const env: {
    APP_ENV?: string;
    AUTH_SECRET?: string;
    AUTH_GOOGLE_ID?: string;
    AUTH_GOOGLE_SECRET?: string;
    VAPID_PUBLIC_KEY?: string;
    VAPID_PRIVATE_KEY?: string;
    VAPID_SUBJECT?: string;
    DB: import("@cloudflare/workers-types").D1Database;
    ROOM_HUB: import("@cloudflare/workers-types").DurableObjectNamespace;
  };
}
