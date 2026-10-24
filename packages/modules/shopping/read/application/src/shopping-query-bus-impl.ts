import type { Context, ProtectedContext } from "@contracts/shared-kernel/server";
import {
  ProductNotFoundError,
  ShoppingQueryType,
  ShoppingUnauthorizedError,
  UnknownShoppingQueryError,
} from "@contracts/shopping-public";
import type { ShoppingError, ShoppingQuery, ShoppingQueryResult } from "@contracts/shopping-public";
import type { ShoppingQueryBus } from "@contracts/shopping-server";
import {
  computePredictions,
  estimateCycleDays,
  type ShoppingReadModelStore,
} from "@modules/shopping-read-model";
import { errAsync, okAsync, ResultAsync } from "neverthrow";

export type Clock = () => Date;

export class ShoppingQueryBusImpl implements ShoppingQueryBus {
  constructor(
    private readonly store: ShoppingReadModelStore,
    private readonly clock: Clock = () => new Date(),
  ) {}

  execute<TQuery extends ShoppingQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<ShoppingQueryResult<TQuery>, ShoppingError> {
    if (context.kind !== "protected") return errAsync(new ShoppingUnauthorizedError());
    return this.dispatch(query, context) as ResultAsync<ShoppingQueryResult<TQuery>, ShoppingError>;
  }

  private dispatch(
    query: ShoppingQuery,
    { roomId }: ProtectedContext,
  ): ResultAsync<unknown, ShoppingError> {
    switch (query.queryType) {
      case ShoppingQueryType.GetShoppingList:
        return ResultAsync.fromSafePromise(
          this.store.getListItems(roomId).then((items) => ({ items })),
        );
      case ShoppingQueryType.ListProducts:
        return ResultAsync.fromSafePromise(
          this.store.listProducts(roomId, query.includeHidden ?? false),
        );
      case ShoppingQueryType.GetProductDetail:
        return ResultAsync.fromSafePromise(
          this.store.getProductDetail(roomId, query.productId),
        ).andThen((detail) =>
          detail
            ? okAsync({
                product: detail.product,
                purchases: detail.purchases,
                estimatedCycleDays: estimateCycleDays(detail.purchases.map((p) => p.purchasedAt)),
              })
            : errAsync(new ProductNotFoundError(query.productId)),
        );
      case ShoppingQueryType.ListPredictions:
        return ResultAsync.fromSafePromise(
          this.store
            .getPredictionSources(roomId)
            .then((sources) => computePredictions(sources, this.clock())),
        );
      default:
        return errAsync(new UnknownShoppingQueryError((query as ShoppingQuery).queryType));
    }
  }
}
