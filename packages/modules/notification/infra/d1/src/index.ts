import type { PushSubscriptionDto } from "@contracts/notification-public";
import type { NotificationReadModelStore } from "@modules/notification-read-model";
import type {
  PushSubscription,
  PushSubscriptionRepository,
} from "@modules/notification-write-model";
import { pushSubscriptionsTable, type AppDatabase } from "@platform/db-d1";
import { and, asc, eq } from "drizzle-orm";

export class D1PushSubscriptionRepository implements PushSubscriptionRepository {
  constructor(private readonly db: AppDatabase) {}

  async save(subscription: PushSubscription): Promise<void> {
    const timestamp = new Date().toISOString();
    await this.db
      .insert(pushSubscriptionsTable)
      .values({ ...subscription, createdAt: timestamp, updatedAt: timestamp })
      .onConflictDoUpdate({
        target: pushSubscriptionsTable.endpoint,
        set: {
          roomId: subscription.roomId,
          userId: subscription.userId,
          p256dh: subscription.p256dh,
          auth: subscription.auth,
          updatedAt: timestamp,
        },
      });
  }

  async delete(userId: string, endpoint: string): Promise<boolean> {
    const deleted = await this.db
      .delete(pushSubscriptionsTable)
      .where(
        and(
          eq(pushSubscriptionsTable.userId, userId),
          eq(pushSubscriptionsTable.endpoint, endpoint),
        ),
      )
      .returning({ id: pushSubscriptionsTable.id });
    return deleted.length > 0;
  }
}

export class D1NotificationReadModelStore implements NotificationReadModelStore {
  constructor(private readonly db: AppDatabase) {}

  async listRoomPushSubscriptions(roomId: string): Promise<PushSubscriptionDto[]> {
    return this.db
      .select({
        userId: pushSubscriptionsTable.userId,
        endpoint: pushSubscriptionsTable.endpoint,
        p256dh: pushSubscriptionsTable.p256dh,
        auth: pushSubscriptionsTable.auth,
      })
      .from(pushSubscriptionsTable)
      .where(eq(pushSubscriptionsTable.roomId, roomId))
      .orderBy(asc(pushSubscriptionsTable.createdAt));
  }
}
