import type { Context, QueryBus } from "@contracts/shared-kernel/server";
import type { ShoppingError, ShoppingQuery, ShoppingQueryResult } from "@contracts/shopping-public";
import type { ResultAsync } from "neverthrow";

export interface ShoppingQueryBus extends QueryBus<ShoppingQuery, unknown, ShoppingError> {
  execute<TQuery extends ShoppingQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<ShoppingQueryResult<TQuery>, ShoppingError>;
}
