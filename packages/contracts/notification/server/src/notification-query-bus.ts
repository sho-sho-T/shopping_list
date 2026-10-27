import type {
  NotificationError,
  NotificationQuery,
  NotificationQueryResult,
} from "@contracts/notification-public";
import type { Context, QueryBus } from "@contracts/shared-kernel/server";
import type { ResultAsync } from "neverthrow";

export interface NotificationQueryBus extends QueryBus<
  NotificationQuery,
  unknown,
  NotificationError
> {
  execute<TQuery extends NotificationQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<NotificationQueryResult<TQuery>, NotificationError>;
}
