import type { DurableObjectState } from "@cloudflare/workers-types";
import { NotificationCommandType, NotificationQueryType } from "@contracts/notification-public";
import type { PushSubscriptionDto } from "@contracts/notification-public";
import type { RoomDto } from "@contracts/room-public";
import { RoomQueryType } from "@contracts/room-public";
import { createProtectedContext } from "@contracts/shared-kernel/server";
import { ShoppingQueryType } from "@contracts/shopping-public";
import { logger } from "@lib/public-logger";
import { normalizeName } from "@modules/shopping-write-model";

import { createRequestScope, Tokens } from "../di/index.server";
import type { AppEnv } from "../platform/cloudflare.server";
import { getVapidKeys } from "../push/vapid.server";
import { WebPushSender } from "../push/web-push";
import {
  composeNotification,
  emptyActivityState,
  nextAlarmAt,
  recordActivity,
  takeDueDeliveries,
} from "./room-activity";
import type { ActivityState, Delivery, RoomActivity } from "./room-activity";
import type { RoomChangedMessage, RoomNotifyRequest } from "./room-notifier.server";

// workers-types の WebSocket と DOM の WebSocket は型が異なるため、このファイル内では最小限の形で扱う
interface HubSocket {
  send(message: string): void;
  close(code?: number, reason?: string): void;
}

declare const WebSocketPair: new () => { 0: unknown; 1: unknown };

const STATE_KEY = "activity";
const ROOM_KEY = "roomId";
/** 買い物中の通知は、すぐ届かなければ意味が薄いので短めにする */
const SHOPPING_TTL_SEC = 15 * 60;
const BATCH_TTL_SEC = 12 * 60 * 60;

/**
 * ルームごとに1つ作られる、変更通知の配信所。
 * - 接続中の WebSocket に「ルームのデータが変わった」ことだけを伝える。Hibernation API を使い、待機中は課金されない
 * - 買うものが増えたら、ほかのメンバーにプッシュ通知を送る。まとめる・すぐ送るの判断は alarm で行う
 */
export class RoomHub {
  private sender: WebPushSender | null | undefined;

  constructor(
    private readonly state: DurableObjectState,
    private readonly env: AppEnv,
  ) {}

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1] as Parameters<DurableObjectState["acceptWebSocket"]>[0]);
      return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
    }

    if (request.method === "POST" && new URL(request.url).pathname === "/notify") {
      const { roomId, by, activity } = (await request.json()) as RoomNotifyRequest;
      const message: RoomChangedMessage = { type: "changed", by, at: new Date().toISOString() };
      this.broadcast(JSON.stringify(message));
      if (activity && this.getSender()) await this.record(roomId, by, activity);
      return new Response(null, { status: 204 });
    }

    return new Response("Not found", { status: 404 });
  }

  webSocketMessage(socket: HubSocket, message: string | ArrayBuffer): void {
    // クライアントの keep-alive
    if (message === "ping") socket.send("pong");
  }

  webSocketClose(socket: HubSocket, code: number): void {
    try {
      socket.close(code === 1005 ? 1000 : code);
    } catch {
      // すでに閉じている
    }
  }

  async alarm(): Promise<void> {
    const roomId = await this.state.storage.get<string>(ROOM_KEY);
    const sender = this.getSender();
    const pending = await this.state.storage.get<ActivityState>(STATE_KEY);
    const [first] = pending?.events ?? [];
    if (!roomId || !sender || !first) return;

    // 誰が操作したかは問わないため、記録済みの操作者でルームを読む
    const ctx = createProtectedContext(first.by, roomId);
    const scope = createRequestScope(this.env);
    const room = await scope
      .resolve(Tokens.roomQueryBus)
      .execute({ queryType: RoomQueryType.GetRoom }, ctx)
      .unwrapOr(null);
    if (!room) {
      // 次の操作で再び alarm が予約されるまで、残った操作は送らずに置いておく
      logger.warn(`[PUSH] room not found: ${roomId}`);
      return;
    }

    // ルームを読んでいる間に記録された操作も含めるため、読み直してから進める
    const now = Date.now();
    const latest = (await this.state.storage.get<ActivityState>(STATE_KEY)) ?? emptyActivityState;
    const { state, deliveries } = takeDueDeliveries(
      latest,
      room.members.map((m) => m.userId),
      now,
    );
    // 送る前に進めておく（送信に失敗して alarm が再実行されても、同じ通知を重ねて送らない）
    await this.state.storage.put(STATE_KEY, state);
    await this.schedule(state, now);

    if (deliveries.length === 0) return;
    try {
      await this.deliver(sender, roomId, room, deliveries);
    } catch (e) {
      logger.error("[PUSH] delivery failed:", e);
    }
  }

  private broadcast(message: string): void {
    for (const socket of this.state.getWebSockets() as unknown as HubSocket[]) {
      try {
        socket.send(message);
      } catch {
        // 切断済みのソケットは webSocketClose で片付く
      }
    }
  }

  /** VAPID が未設定なら通知機能を使わない（操作の記録もしない） */
  private getSender(): WebPushSender | null {
    if (this.sender === undefined) {
      const keys = getVapidKeys(this.env);
      this.sender = keys ? new WebPushSender(keys) : null;
    }
    return this.sender;
  }

  private async record(roomId: string, by: string, activity: RoomActivity): Promise<void> {
    const now = Date.now();
    const current = (await this.state.storage.get<ActivityState>(STATE_KEY)) ?? emptyActivityState;
    const next = recordActivity(current, by, activity, now);
    await this.state.storage.put({ [STATE_KEY]: next, [ROOM_KEY]: roomId });
    await this.schedule(next, now);
  }

  /** 次の確認時刻が今の予約より早いときだけ予約し直す */
  private async schedule(state: ActivityState, now: number): Promise<void> {
    const at = nextAlarmAt(state, now);
    if (at === null) return;
    const current = await this.state.storage.getAlarm();
    if (current === null || at < current) await this.state.storage.setAlarm(at);
  }

  private async deliver(
    sender: WebPushSender,
    roomId: string,
    room: RoomDto,
    deliveries: Delivery[],
  ): Promise<void> {
    const scope = createRequestScope(this.env);
    const ctx = createProtectedContext(deliveries[0]!.events[0]!.by, roomId);
    const [list, subscriptions] = await Promise.all([
      scope
        .resolve(Tokens.shoppingQueryBus)
        .execute({ queryType: ShoppingQueryType.GetShoppingList }, ctx)
        .unwrapOr(null),
      scope
        .resolve(Tokens.notificationQueryBus)
        .execute({ queryType: NotificationQueryType.ListRoomPushSubscriptions }, ctx)
        .unwrapOr([] as PushSubscriptionDto[]),
    ]);
    if (!list) return;

    const toBuy = list.items.filter((item) => item.status === "unchecked");
    const memberNames = new Map(room.members.map((m) => [m.userId, m.name]));

    const sends = deliveries.flatMap((delivery) => {
      // 送るまでの間に買った・消したものは知らせない
      const names = new Set<string>();
      const actors = new Set<string>();
      for (const event of delivery.events) {
        const nameKey = event.name ? normalizeName(event.name) : undefined;
        const item = toBuy.find((i) =>
          event.itemId ? i.id === event.itemId : normalizeName(i.name) === nameKey,
        );
        if (!item) continue;
        names.add(item.name);
        actors.add(memberNames.get(event.by) ?? "メンバー");
      }
      if (names.size === 0) return [];

      const payload = composeNotification({
        shopping: delivery.shopping,
        actorNames: [...actors],
        names: [...names],
        badge: toBuy.length,
      });
      return subscriptions
        .filter((s) => s.userId === delivery.recipient)
        .map((s) => this.send(sender, roomId, s, JSON.stringify(payload), delivery.shopping));
    });
    await Promise.all(sends);
  }

  private async send(
    sender: WebPushSender,
    roomId: string,
    subscription: PushSubscriptionDto,
    payload: string,
    shopping: boolean,
  ): Promise<void> {
    try {
      const result = await sender.send(subscription, payload, {
        ttl: shopping ? SHOPPING_TTL_SEC : BATCH_TTL_SEC,
        urgency: shopping ? "high" : "normal",
        // まとめ通知は、端末に届く前なら新しいもので置き換える
        ...(shopping ? {} : { topic: "kauka-added" }),
      });
      if (result.ok) return;
      if (!result.gone) {
        logger.warn(`[PUSH] push service responded ${result.status}`);
        return;
      }
      // 購読が失効している（ブラウザで通知をブロックした・アンインストールしたなど）
      await createRequestScope(this.env).resolve(Tokens.notificationCommandBus).execute(
        {
          commandType: NotificationCommandType.RemovePushSubscription,
          endpoint: subscription.endpoint,
        },
        createProtectedContext(subscription.userId, roomId),
      );
    } catch (e) {
      logger.error("[PUSH] send failed:", e);
    }
  }
}
