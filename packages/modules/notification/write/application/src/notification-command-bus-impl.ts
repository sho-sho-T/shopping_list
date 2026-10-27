import {
  NotificationCommandType,
  UnknownNotificationCommandError,
} from "@contracts/notification-public";
import type { NotificationCommand, NotificationError } from "@contracts/notification-public";
import type { NotificationCommandBus } from "@contracts/notification-server";
import type { Context } from "@contracts/shared-kernel/server";
import { errAsync, type ResultAsync } from "neverthrow";

import type {
  RemovePushSubscriptionHandler,
  SavePushSubscriptionHandler,
} from "./handlers/push-subscription-handlers";

export interface NotificationCommandHandlers {
  savePushSubscription: SavePushSubscriptionHandler;
  removePushSubscription: RemovePushSubscriptionHandler;
}

export class NotificationCommandBusImpl implements NotificationCommandBus {
  constructor(private readonly handlers: NotificationCommandHandlers) {}

  execute(command: NotificationCommand, context: Context): ResultAsync<void, NotificationError> {
    switch (command.commandType) {
      case NotificationCommandType.SavePushSubscription:
        return this.handlers.savePushSubscription.execute(command, context);
      case NotificationCommandType.RemovePushSubscription:
        return this.handlers.removePushSubscription.execute(command, context);
      default:
        return errAsync(
          new UnknownNotificationCommandError((command as NotificationCommand).commandType),
        );
    }
  }
}
