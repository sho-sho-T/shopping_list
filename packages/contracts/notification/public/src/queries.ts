import { querySchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

import type { PushSubscriptionDto } from "./dto";

export enum NotificationQueryType {
  ListRoomPushSubscriptions = "ListRoomPushSubscriptions",
}

/** ログインユーザーのルームに属する全メンバーの購読情報（サーバー内部での配信用） */
export const ListRoomPushSubscriptionsQuerySchema = querySchema(
  NotificationQueryType.ListRoomPushSubscriptions,
);

export type ListRoomPushSubscriptionsQuery = z.infer<typeof ListRoomPushSubscriptionsQuerySchema>;

export const NotificationQuerySchema = z.discriminatedUnion("queryType", [
  ListRoomPushSubscriptionsQuerySchema,
]);

export type NotificationQuery = z.infer<typeof NotificationQuerySchema>;

export interface NotificationQueryResultMap {
  [NotificationQueryType.ListRoomPushSubscriptions]: PushSubscriptionDto[];
}

export type NotificationQueryResult<TQuery extends NotificationQuery> =
  NotificationQueryResultMap[TQuery["queryType"]];
