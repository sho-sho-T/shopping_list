import {
  AddItemInputSchema,
  GetProductDetailInputSchema,
  ItemIdInputSchema,
  ListProductsInputSchema,
  ProductIdInputSchema,
  SetProductCycleInputSchema,
  ShoppingCommandType,
  ShoppingQueryType,
  UpdateItemInputSchema,
  UpdateProductInputSchema,
} from "@contracts/shopping-public";
import { createServerFn } from "@tanstack/react-start";

import { Tokens } from "../../di/index.server";
import { commandHandler, queryHandler } from "../../lib/handler.server";

// --- queries

export const getShoppingList = createServerFn({ method: "GET" }).handler(
  queryHandler(({ ctx, container }) =>
    container
      .resolve(Tokens.shoppingQueryBus)
      .execute({ queryType: ShoppingQueryType.GetShoppingList }, ctx),
  ),
);

export const listProducts = createServerFn({ method: "GET" })
  .inputValidator(ListProductsInputSchema)
  .handler(
    queryHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingQueryBus)
        .execute(
          { queryType: ShoppingQueryType.ListProducts, includeHidden: data.includeHidden },
          ctx,
        ),
    ),
  );

export const getProductDetail = createServerFn({ method: "GET" })
  .inputValidator(GetProductDetailInputSchema)
  .handler(
    queryHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingQueryBus)
        .execute({ queryType: ShoppingQueryType.GetProductDetail, productId: data.productId }, ctx),
    ),
  );

export const listPredictions = createServerFn({ method: "GET" }).handler(
  queryHandler(({ ctx, container }) =>
    container
      .resolve(Tokens.shoppingQueryBus)
      .execute({ queryType: ShoppingQueryType.ListPredictions }, ctx),
  ),
);

// --- commands

export const addItem = createServerFn({ method: "POST" })
  .inputValidator(AddItemInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.AddItem, ...data }, ctx),
    ),
  );

export const addProductToList = createServerFn({ method: "POST" })
  .inputValidator(ProductIdInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.AddProductToList, ...data }, ctx),
    ),
  );

export const checkItem = createServerFn({ method: "POST" })
  .inputValidator(ItemIdInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.CheckItem, ...data }, ctx),
    ),
  );

export const uncheckItem = createServerFn({ method: "POST" })
  .inputValidator(ItemIdInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.UncheckItem, ...data }, ctx),
    ),
  );

export const removeItem = createServerFn({ method: "POST" })
  .inputValidator(ItemIdInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.RemoveItem, ...data }, ctx),
    ),
  );

export const clearCheckedItems = createServerFn({ method: "POST" }).handler(
  commandHandler(({ ctx, container }) =>
    container
      .resolve(Tokens.shoppingCommandBus)
      .execute({ commandType: ShoppingCommandType.ClearCheckedItems }, ctx),
  ),
);

export const updateItem = createServerFn({ method: "POST" })
  .inputValidator(UpdateItemInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.UpdateItem, ...data }, ctx),
    ),
  );

export const updateProduct = createServerFn({ method: "POST" })
  .inputValidator(UpdateProductInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.UpdateProduct, ...data }, ctx),
    ),
  );

export const setProductCycle = createServerFn({ method: "POST" })
  .inputValidator(SetProductCycleInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.SetProductCycle, ...data }, ctx),
    ),
  );

export const hideProduct = createServerFn({ method: "POST" })
  .inputValidator(ProductIdInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.HideProduct, ...data }, ctx),
    ),
  );

export const unhideProduct = createServerFn({ method: "POST" })
  .inputValidator(ProductIdInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.UnhideProduct, ...data }, ctx),
    ),
  );

export const snoozePrediction = createServerFn({ method: "POST" })
  .inputValidator(ProductIdInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.SnoozePrediction, ...data }, ctx),
    ),
  );
