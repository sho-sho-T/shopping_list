import { commandSchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

import { CategorySchema } from "./category";
import { CycleModeSchema } from "./dto";

export enum ShoppingCommandType {
  AddItem = "AddItem",
  AddProductToList = "AddProductToList",
  CheckItem = "CheckItem",
  UncheckItem = "UncheckItem",
  RemoveItem = "RemoveItem",
  ClearCheckedItems = "ClearCheckedItems",
  UpdateItem = "UpdateItem",
  UpdateProduct = "UpdateProduct",
  SetProductCycle = "SetProductCycle",
  HideProduct = "HideProduct",
  UnhideProduct = "UnhideProduct",
  SnoozePrediction = "SnoozePrediction",
}

export const NameSchema = z.string().trim().min(1).max(50);
export const QuantitySchema = z.number().int().min(1).max(99);
export const CycleDaysSchema = z.number().int().min(1).max(365);

const IdSchema = z.string().uuid();

// --- inputs（server function の入力。commandType を含まない）

export const AddItemInputSchema = z.object({
  name: NameSchema,
  quantity: QuantitySchema.optional(),
  category: CategorySchema.optional(),
  saveAsProduct: z.boolean().optional(),
});
export type AddItemInput = z.infer<typeof AddItemInputSchema>;

export const ProductIdInputSchema = z.object({ productId: IdSchema });
export type ProductIdInput = z.infer<typeof ProductIdInputSchema>;

export const ItemIdInputSchema = z.object({ itemId: IdSchema });
export type ItemIdInput = z.infer<typeof ItemIdInputSchema>;

export const UpdateItemInputSchema = z.object({
  itemId: IdSchema,
  quantity: QuantitySchema.optional(),
  category: CategorySchema.optional(),
});
export type UpdateItemInput = z.infer<typeof UpdateItemInputSchema>;

export const UpdateProductInputSchema = z.object({
  productId: IdSchema,
  name: NameSchema.optional(),
  category: CategorySchema.optional(),
});
export type UpdateProductInput = z.infer<typeof UpdateProductInputSchema>;

export const SetProductCycleInputSchema = z
  .object({
    productId: IdSchema,
    mode: CycleModeSchema,
    manualCycleDays: CycleDaysSchema.optional(),
  })
  .refine((v) => v.mode === "auto" || v.manualCycleDays !== undefined, {
    message: "manualCycleDays is required when mode is manual",
    path: ["manualCycleDays"],
  });
export type SetProductCycleInput = z.infer<typeof SetProductCycleInputSchema>;

// --- commands

export const AddItemCommandSchema = commandSchema(ShoppingCommandType.AddItem).extend(
  AddItemInputSchema.shape,
);
export type AddItemCommand = z.infer<typeof AddItemCommandSchema>;

export const AddProductToListCommandSchema = commandSchema(
  ShoppingCommandType.AddProductToList,
).extend(ProductIdInputSchema.shape);
export type AddProductToListCommand = z.infer<typeof AddProductToListCommandSchema>;

export const CheckItemCommandSchema = commandSchema(ShoppingCommandType.CheckItem).extend(
  ItemIdInputSchema.shape,
);
export type CheckItemCommand = z.infer<typeof CheckItemCommandSchema>;

export const UncheckItemCommandSchema = commandSchema(ShoppingCommandType.UncheckItem).extend(
  ItemIdInputSchema.shape,
);
export type UncheckItemCommand = z.infer<typeof UncheckItemCommandSchema>;

export const RemoveItemCommandSchema = commandSchema(ShoppingCommandType.RemoveItem).extend(
  ItemIdInputSchema.shape,
);
export type RemoveItemCommand = z.infer<typeof RemoveItemCommandSchema>;

export const ClearCheckedItemsCommandSchema = commandSchema(ShoppingCommandType.ClearCheckedItems);
export type ClearCheckedItemsCommand = z.infer<typeof ClearCheckedItemsCommandSchema>;

export const UpdateItemCommandSchema = commandSchema(ShoppingCommandType.UpdateItem).extend(
  UpdateItemInputSchema.shape,
);
export type UpdateItemCommand = z.infer<typeof UpdateItemCommandSchema>;

export const UpdateProductCommandSchema = commandSchema(ShoppingCommandType.UpdateProduct).extend(
  UpdateProductInputSchema.shape,
);
export type UpdateProductCommand = z.infer<typeof UpdateProductCommandSchema>;

export const SetProductCycleCommandSchema = commandSchema(
  ShoppingCommandType.SetProductCycle,
).extend({
  productId: IdSchema,
  mode: CycleModeSchema,
  manualCycleDays: CycleDaysSchema.optional(),
});
export type SetProductCycleCommand = z.infer<typeof SetProductCycleCommandSchema>;

export const HideProductCommandSchema = commandSchema(ShoppingCommandType.HideProduct).extend(
  ProductIdInputSchema.shape,
);
export type HideProductCommand = z.infer<typeof HideProductCommandSchema>;

export const UnhideProductCommandSchema = commandSchema(ShoppingCommandType.UnhideProduct).extend(
  ProductIdInputSchema.shape,
);
export type UnhideProductCommand = z.infer<typeof UnhideProductCommandSchema>;

export const SnoozePredictionCommandSchema = commandSchema(
  ShoppingCommandType.SnoozePrediction,
).extend(ProductIdInputSchema.shape);
export type SnoozePredictionCommand = z.infer<typeof SnoozePredictionCommandSchema>;

export const ShoppingCommandSchema = z.discriminatedUnion("commandType", [
  AddItemCommandSchema,
  AddProductToListCommandSchema,
  CheckItemCommandSchema,
  UncheckItemCommandSchema,
  RemoveItemCommandSchema,
  ClearCheckedItemsCommandSchema,
  UpdateItemCommandSchema,
  UpdateProductCommandSchema,
  SetProductCycleCommandSchema,
  HideProductCommandSchema,
  UnhideProductCommandSchema,
  SnoozePredictionCommandSchema,
]);

export type ShoppingCommand = z.infer<typeof ShoppingCommandSchema>;
