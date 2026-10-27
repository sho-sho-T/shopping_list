// ルームの操作履歴から「誰に・いつ」通知を送るかを決める。RoomHub（Durable Object）の状態として保存する。
//
// - 相手が買うものを増やしたら（追加・チェックを外して戻す）、数分ぶんをまとめて1通にする
// - 受け取る人が買い物中（直近にチェックしている）なら、まとめずにすぐ送る

/** まとめ通知の待ち時間。最初の追加からこの時間が経ったら送る */
export const BATCH_WINDOW_MS = 3 * 60_000;
/** 最後のチェックからこの時間以内なら「お店にいる」とみなす */
export const SHOPPING_WINDOW_MS = 10 * 60_000;
/** 送れずに残った操作はこの時間で捨てる */
const EVENT_RETENTION_MS = 60 * 60_000;

export type RoomActivity =
  /** 買うものが増えた。追加は name（itemId は未確定）、チェックを外したときは itemId で特定する */
  { kind: "added"; itemId?: string; name?: string } | { kind: "checked" };

export interface AddedEvent {
  readonly seq: number;
  readonly by: string;
  readonly at: number;
  readonly itemId?: string;
  readonly name?: string;
}

export interface ActivityState {
  readonly nextSeq: number;
  readonly events: readonly AddedEvent[];
  /** 受け取る人ごとの、確認済み（送った・送る必要がなかった）最後の seq */
  readonly seen: Readonly<Record<string, number>>;
  readonly lastCheckedAt: Readonly<Record<string, number>>;
  /** 最後に確認したルームメンバー。まだ確認していなければ空 */
  readonly memberIds: readonly string[];
}

export const emptyActivityState: ActivityState = {
  nextSeq: 1,
  events: [],
  seen: {},
  lastCheckedAt: {},
  memberIds: [],
};

export interface Delivery {
  readonly recipient: string;
  readonly events: readonly AddedEvent[];
  /** 受け取る人が買い物中のため、まとめずに送る */
  readonly shopping: boolean;
}

export function recordActivity(
  state: ActivityState,
  by: string,
  activity: RoomActivity,
  now: number,
): ActivityState {
  if (activity.kind === "checked") {
    return { ...state, lastCheckedAt: { ...state.lastCheckedAt, [by]: now } };
  }
  const event: AddedEvent = {
    seq: state.nextSeq,
    by,
    at: now,
    ...(activity.itemId ? { itemId: activity.itemId } : {}),
    ...(activity.name ? { name: activity.name } : {}),
  };
  return { ...state, nextSeq: state.nextSeq + 1, events: [...state.events, event] };
}

export function isShopping(state: ActivityState, userId: string, now: number): boolean {
  const at = state.lastCheckedAt[userId];
  return at !== undefined && now - at < SHOPPING_WINDOW_MS;
}

function pendingFor(state: ActivityState, recipient: string): AddedEvent[] {
  const seen = state.seen[recipient] ?? 0;
  return state.events.filter((e) => e.seq > seen && e.by !== recipient);
}

/** 次に配信を確認すべき時刻。確認するものがなければ null */
export function nextAlarmAt(state: ActivityState, now: number): number | null {
  if (state.events.length === 0) return null;
  // 誰に届けるかわからないうちは、すぐにメンバーを確認する
  if (state.memberIds.length === 0) return now;
  let next: number | null = null;
  for (const recipient of state.memberIds) {
    const [oldest] = pendingFor(state, recipient);
    if (!oldest) continue;
    const at = isShopping(state, recipient, now) ? now : oldest.at + BATCH_WINDOW_MS;
    next = next === null ? at : Math.min(next, at);
  }
  return next;
}

/** 送る時刻になった配信を取り出し、送ったものとして状態を進める */
export function takeDueDeliveries(
  state: ActivityState,
  memberIds: readonly string[],
  now: number,
): { state: ActivityState; deliveries: Delivery[] } {
  const deliveries: Delivery[] = [];
  const seen: Record<string, number> = {};
  const lastSeq = state.nextSeq - 1;

  for (const recipient of memberIds) {
    const pending = pendingFor(state, recipient);
    const shopping = isShopping(state, recipient, now);
    const [oldest] = pending;
    if (!oldest) {
      seen[recipient] = lastSeq;
    } else if (shopping || oldest.at + BATCH_WINDOW_MS <= now) {
      deliveries.push({ recipient, events: pending, shopping });
      seen[recipient] = lastSeq;
    } else {
      seen[recipient] = state.seen[recipient] ?? 0;
    }
  }

  const seenByAll = memberIds.length > 0 ? Math.min(...memberIds.map((id) => seen[id] ?? 0)) : 0;
  const lastCheckedAt = Object.fromEntries(
    Object.entries(state.lastCheckedAt).filter(([, at]) => now - at < SHOPPING_WINDOW_MS),
  );
  return {
    deliveries,
    state: {
      nextSeq: state.nextSeq,
      events: state.events.filter((e) => e.seq > seenByAll && now - e.at < EVENT_RETENTION_MS),
      seen,
      lastCheckedAt,
      memberIds: [...memberIds],
    },
  };
}

export interface NotificationPayload {
  title: string;
  body: string;
  url: string;
  /** アプリアイコンのバッジ（買うものの件数） */
  badge: number;
  /** 同じ tag の通知は置き換えられる。買い物中の通知は1件ずつ残すため付けない */
  tag?: string;
}

const MAX_NAMES = 3;

/** 通知の文面。names は今も「買うもの」にある商品名（重複なし） */
export function composeNotification(params: {
  shopping: boolean;
  actorNames: readonly string[];
  names: readonly string[];
  badge: number;
}): NotificationPayload {
  const actor = params.actorNames.length === 1 ? `${params.actorNames[0]}さん` : "メンバー";
  const shown = params.names
    .slice(0, MAX_NAMES)
    .map((n) => `「${n}」`)
    .join("");
  const rest = params.names.length - MAX_NAMES;
  const items = rest > 0 ? `${shown}ほか${rest}件` : shown;
  return {
    title: params.shopping ? "買い物中に追加されました" : "買うものが追加されました",
    body: `${actor}が${items}を追加しました`,
    url: "/",
    badge: params.badge,
    ...(params.shopping ? {} : { tag: "kauka-added" }),
  };
}
