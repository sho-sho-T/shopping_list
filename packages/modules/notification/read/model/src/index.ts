import type { PushSubscriptionDto } from "@contracts/notification-public";

export interface NotificationReadModelStore {
  listRoomPushSubscriptions(roomId: string): Promise<PushSubscriptionDto[]>;
}
