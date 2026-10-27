import {
  InvalidPushEndpointError,
  NotificationUnauthorizedError,
} from "@contracts/notification-public";
import type {
  NotificationError,
  RemovePushSubscriptionCommand,
  SavePushSubscriptionCommand,
} from "@contracts/notification-public";
import type { Context } from "@contracts/shared-kernel/server";
import { createPushSubscription } from "@modules/notification-write-model";
import type { PushSubscriptionRepository } from "@modules/notification-write-model";
import { errAsync, ResultAsync } from "neverthrow";
import { v7 as uuidv7 } from "uuid";

type Result_ = ResultAsync<void, NotificationError>;

export class SavePushSubscriptionHandler {
  constructor(private readonly subscriptions: PushSubscriptionRepository) {}

  execute(command: SavePushSubscriptionCommand, context: Context): Result_ {
    if (context.kind !== "protected") return errAsync(new NotificationUnauthorizedError());
    const subscription = createPushSubscription({
      id: uuidv7(),
      roomId: context.roomId,
      userId: context.userId,
      endpoint: command.endpoint,
      p256dh: command.keys.p256dh,
      auth: command.keys.auth,
    });
    if (!subscription) return errAsync(new InvalidPushEndpointError(command.endpoint));
    return ResultAsync.fromSafePromise(this.subscriptions.save(subscription));
  }
}

/** 通知をオフにしたとき、または配信先が失効していたときに呼ぶ。購読が無ければ何もしない（冪等） */
export class RemovePushSubscriptionHandler {
  constructor(private readonly subscriptions: PushSubscriptionRepository) {}

  execute(command: RemovePushSubscriptionCommand, context: Context): Result_ {
    if (context.kind !== "protected") return errAsync(new NotificationUnauthorizedError());
    return ResultAsync.fromSafePromise(
      this.subscriptions.delete(context.userId, command.endpoint).then(() => undefined),
    );
  }
}
