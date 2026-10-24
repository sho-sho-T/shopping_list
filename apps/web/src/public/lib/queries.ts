import { queryOptions } from "@tanstack/react-query";

import { getMe } from "~/server/features/room/room";
import {
  getProductDetail,
  getShoppingList,
  listPredictions,
  listProducts,
} from "~/server/features/shopping/shopping";

/** ルームの変更通知（WebSocket）を受けたら、この prefix 配下をまとめて再取得する */
export const SHOPPING_KEY = ["shopping"] as const;

const staleTime = 5_000;

export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  queryFn: () => getMe(),
  staleTime: 60_000,
});

export const shoppingListQueryOptions = queryOptions({
  queryKey: [...SHOPPING_KEY, "list"],
  queryFn: () => getShoppingList(),
  staleTime,
});

export const productsQueryOptions = queryOptions({
  queryKey: [...SHOPPING_KEY, "products"],
  queryFn: () => listProducts({ data: {} }),
  staleTime,
});

export const hiddenProductsQueryOptions = queryOptions({
  queryKey: [...SHOPPING_KEY, "products", "with-hidden"],
  queryFn: () => listProducts({ data: { includeHidden: true } }),
  staleTime,
});

export const predictionsQueryOptions = queryOptions({
  queryKey: [...SHOPPING_KEY, "predictions"],
  queryFn: () => listPredictions(),
  staleTime,
});

export const productDetailQueryOptions = (productId: string) =>
  queryOptions({
    queryKey: [...SHOPPING_KEY, "product", productId],
    queryFn: () => getProductDetail({ data: { productId } }),
    staleTime,
  });
