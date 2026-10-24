import type { RoomError, RoomQuery, RoomQueryResult } from "@contracts/room-public";
import type { QueryBus, Context } from "@contracts/shared-kernel/server";
import type { ResultAsync } from "neverthrow";

export interface RoomQueryBus extends QueryBus<RoomQuery, unknown, RoomError> {
  execute<TQuery extends RoomQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<RoomQueryResult<TQuery>, RoomError>;
}
