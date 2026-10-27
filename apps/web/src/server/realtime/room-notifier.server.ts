import { ShoppingCommandType } from "@contracts/shopping-public";
import type { ShoppingCommand } from "@contracts/shopping-public";
import { logger } from "@lib/public-logger";

import type { AppEnv } from "../platform/cloudflare.server";
import type { RoomActivity } from "./room-activity";

export interface RoomChangedMessage {
  type: "changed";
  by: string;
  at: string;
}

/** RoomHub の `/notify` に送る内容 */
export interface RoomNotifyRequest {
  roomId: string;
  by: string;
  /** プッシュ通知の判断に使う操作。通知に関係しないコマンドでは省略する */
  activity?: RoomActivity;
}

/** プッシュ通知に関係する操作だけを取り出す（買うものが増えた / 買い物中のチェック） */
export function toRoomActivity(command: ShoppingCommand): RoomActivity | undefined {
  switch (command.commandType) {
    case ShoppingCommandType.AddItem:
      return { kind: "added", name: command.name };
    case ShoppingCommandType.UncheckItem:
      return { kind: "added", itemId: command.itemId };
    case ShoppingCommandType.CheckItem:
      return { kind: "checked" };
    default:
      return undefined;
  }
}

/** ルームに接続中の端末へ「データが変わった」ことを通知する。失敗してもコマンドは失敗にしない */
export async function notifyRoomChanged(
  env: AppEnv,
  roomId: string,
  userId: string,
  activity?: RoomActivity,
): Promise<void> {
  const request: RoomNotifyRequest = { roomId, by: userId, ...(activity ? { activity } : {}) };
  try {
    const stub = env.ROOM_HUB.get(env.ROOM_HUB.idFromName(roomId));
    await stub.fetch("https://room-hub/notify", { method: "POST", body: JSON.stringify(request) });
  } catch (e) {
    logger.error("[REALTIME] notify failed:", e);
  }
}
