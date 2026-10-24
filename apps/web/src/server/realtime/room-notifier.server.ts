import { logger } from "@lib/public-logger";

import type { AppEnv } from "../platform/cloudflare.server";

export interface RoomChangedMessage {
  type: "changed";
  by: string;
  at: string;
}

/** ルームに接続中の端末へ「データが変わった」ことを通知する。失敗してもコマンドは失敗にしない */
export async function notifyRoomChanged(
  env: AppEnv,
  roomId: string,
  userId: string,
): Promise<void> {
  const message: RoomChangedMessage = { type: "changed", by: userId, at: new Date().toISOString() };
  try {
    const stub = env.ROOM_HUB.get(env.ROOM_HUB.idFromName(roomId));
    await stub.fetch("https://room-hub/notify", { method: "POST", body: JSON.stringify(message) });
  } catch (e) {
    logger.error("[REALTIME] notify failed:", e);
  }
}
