import { querySchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

import type { PredictionDto, ProductDetailDto, ProductDto, ShoppingListDto } from "./dto";

export enum ShoppingQueryType {
  GetShoppingList = "GetShoppingList",
  ListProducts = "ListProducts",
  GetProductDetail = "GetProductDetail",
  ListPredictions = "ListPredictions",
}

export const GetShoppingListQuerySchema = querySchema(ShoppingQueryType.GetShoppingList);
export type GetShoppingListQuery = z.infer<typeof GetShoppingListQuerySchema>;

export const ListProductsInputSchema = z.object({ includeHidden: z.boolean().optional() });
export type ListProductsInput = z.infer<typeof ListProductsInputSchema>;

export const ListProductsQuerySchema = querySchema(ShoppingQueryType.ListProducts).extend(
  ListProductsInputSchema.shape,
);
export type ListProductsQuery = z.infer<typeof ListProductsQuerySchema>;

export const GetProductDetailInputSchema = z.object({ productId: z.string().uuid() });
export type GetProductDetailInput = z.infer<typeof GetProductDetailInputSchema>;

export const GetProductDetailQuerySchema = querySchema(ShoppingQueryType.GetProductDetail).extend(
  GetProductDetailInputSchema.shape,
);
export type GetProductDetailQuery = z.infer<typeof GetProductDetailQuerySchema>;

export const ListPredictionsQuerySchema = querySchema(ShoppingQueryType.ListPredictions);
export type ListPredictionsQuery = z.infer<typeof ListPredictionsQuerySchema>;

export const ShoppingQuerySchema = z.discriminatedUnion("queryType", [
  GetShoppingListQuerySchema,
  ListProductsQuerySchema,
  GetProductDetailQuerySchema,
  ListPredictionsQuerySchema,
]);

export type ShoppingQuery = z.infer<typeof ShoppingQuerySchema>;

export interface ShoppingQueryResultMap {
  [ShoppingQueryType.GetShoppingList]: ShoppingListDto;
  [ShoppingQueryType.ListProducts]: ProductDto[];
  [ShoppingQueryType.GetProductDetail]: ProductDetailDto;
  [ShoppingQueryType.ListPredictions]: PredictionDto[];
}

export type ShoppingQueryResult<TQuery extends ShoppingQuery> =
  ShoppingQueryResultMap[TQuery["queryType"]];
