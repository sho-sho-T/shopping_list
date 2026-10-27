import { queryOptions } from "@tanstack/react-query";

import { getPushConfig } from "~/server/features/notification/notification";
import { getMe } from "~/server/features/room/room";
import { getShoppingList } from "~/server/features/shopping/shopping";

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

/** VAPID 公開鍵はデプロイ中に変わらないので取り直さない */
export const pushConfigQueryOptions = queryOptions({
  queryKey: ["push-config"],
  queryFn: () => getPushConfig(),
  staleTime: Number.POSITIVE_INFINITY,
});
