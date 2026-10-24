import {
  RoomNotFoundError,
  RoomQueryType,
  RoomUnauthorizedError,
  UnknownRoomQueryError,
} from "@contracts/room-public";
import type { RoomError, RoomQuery, RoomQueryResult } from "@contracts/room-public";
import type { RoomQueryBus } from "@contracts/room-server";
import type { Context } from "@contracts/shared-kernel/server";
import type { RoomReadModelStore } from "@modules/room-read-model";
import { errAsync, okAsync, ResultAsync } from "neverthrow";

export class RoomQueryBusImpl implements RoomQueryBus {
  constructor(private readonly store: RoomReadModelStore) {}

  execute<TQuery extends RoomQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<RoomQueryResult<TQuery>, RoomError> {
    return this.dispatch(query, context) as ResultAsync<RoomQueryResult<TQuery>, RoomError>;
  }

  private dispatch(query: RoomQuery, context: Context): ResultAsync<unknown, RoomError> {
    switch (query.queryType) {
      case RoomQueryType.FindMemberByEmail:
        // ログイン前（public context）でも呼べる。メールアドレスは小文字で保存している
        return ResultAsync.fromSafePromise(
          this.store.findMemberByEmail(query.email.trim().toLowerCase()).then((m) => m ?? null),
        );
      case RoomQueryType.GetRoom: {
        if (context.kind !== "protected") return errAsync(new RoomUnauthorizedError());
        const roomId = context.roomId;
        return ResultAsync.fromSafePromise(this.store.getRoom(roomId)).andThen((room) =>
          room ? okAsync(room) : errAsync(new RoomNotFoundError(roomId)),
        );
      }
      default:
        return errAsync(new UnknownRoomQueryError((query as RoomQuery).queryType));
    }
  }
}
