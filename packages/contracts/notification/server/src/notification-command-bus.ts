import type { NotificationCommand, NotificationError } from "@contracts/notification-public";
import type { CommandBus, Context } from "@contracts/shared-kernel/server";
import type { ResultAsync } from "neverthrow";

export interface NotificationCommandBus extends CommandBus<NotificationCommand, NotificationError> {
  execute(command: NotificationCommand, context: Context): ResultAsync<void, NotificationError>;
}
