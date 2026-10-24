import { z } from "zod";

import { CategorySchema } from "./category";

export const ItemStatusSchema = z.enum(["unchecked", "checked"]);

export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const CycleModeSchema = z.enum(["auto", "manual"]);

export type CycleMode = z.infer<typeof CycleModeSchema>;

export const ListItemDtoSchema = z.object({
  id: z.string().min(1),
  productId: z.string().nullable(),
  name: z.string().min(1),
  quantity: z.number().int().min(1),
  category: CategorySchema,
  status: ItemStatusSchema,
  checkedAt: z.string().nullable(),
  createdAt: z.string(),
});

export type ListItemDto = z.infer<typeof ListItemDtoSchema>;

export const ShoppingListDtoSchema = z.object({
  items: z.array(ListItemDtoSchema),
});

export type ShoppingListDto = z.infer<typeof ShoppingListDtoSchema>;

export const ProductDtoSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: CategorySchema,
  hidden: z.boolean(),
  onList: z.boolean(),
  cycleMode: CycleModeSchema,
  manualCycleDays: z.number().int().nullable(),
});

export type ProductDto = z.infer<typeof ProductDtoSchema>;

export const PurchaseDtoSchema = z.object({
  id: z.string().min(1),
  quantity: z.number().int().min(1),
  purchasedAt: z.string(),
  purchasedByName: z.string(),
});

export type PurchaseDto = z.infer<typeof PurchaseDtoSchema>;

export const ProductDetailDtoSchema = z.object({
  product: ProductDtoSchema,
  /** 購入履歴（同日まとめ後）から推定した周期。履歴が足りない場合は null */
  estimatedCycleDays: z.number().nullable(),
  purchases: z.array(PurchaseDtoSchema),
});

export type ProductDetailDto = z.infer<typeof ProductDetailDtoSchema>;

export const PredictionDtoSchema = z.object({
  productId: z.string().min(1),
  name: z.string().min(1),
  category: CategorySchema,
  daysSinceLastPurchase: z.number().int().nonnegative(),
  cycleDays: z.number().positive(),
  cycleMode: CycleModeSchema,
  ratio: z.number().nonnegative(),
});

export type PredictionDto = z.infer<typeof PredictionDtoSchema>;
