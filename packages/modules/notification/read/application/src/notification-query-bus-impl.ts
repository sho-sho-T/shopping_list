import {
  NotificationQueryType,
  NotificationUnauthorizedError,
  UnknownNotificationQueryError,
} from "@contracts/notification-public";
import type {
  NotificationError,
  NotificationQuery,
  NotificationQueryResult,
} from "@contracts/notification-public";
import type { NotificationQueryBus } from "@contracts/notification-server";
import type { Context } from "@contracts/shared-kernel/server";
import type { NotificationReadModelStore } from "@modules/notification-read-model";
import { errAsync, ResultAsync } from "neverthrow";

export class NotificationQueryBusImpl implements NotificationQueryBus {
  constructor(private readonly store: NotificationReadModelStore) {}

  execute<TQuery extends NotificationQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<NotificationQueryResult<TQuery>, NotificationError> {
    return this.dispatch(query, context) as ResultAsync<
      NotificationQueryResult<TQuery>,
      NotificationError
    >;
  }

  private dispatch(
    query: NotificationQuery,
    context: Context,
  ): ResultAsync<unknown, NotificationError> {
    if (context.kind !== "protected") return errAsync(new NotificationUnauthorizedError());
    switch (query.queryType) {
      case NotificationQueryType.ListRoomPushSubscriptions:
        return ResultAsync.fromSafePromise(this.store.listRoomPushSubscriptions(context.roomId));
      default:
        return errAsync(new UnknownNotificationQueryError((query as NotificationQuery).queryType));
    }
  }
}
