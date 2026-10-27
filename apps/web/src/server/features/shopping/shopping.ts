import {
  AddItemInputSchema,
  ItemIdInputSchema,
  ShoppingCommandType,
  ShoppingQueryType,
  UpdateItemInputSchema,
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

export const updateItem = createServerFn({ method: "POST" })
  .inputValidator(UpdateItemInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.shoppingCommandBus)
        .execute({ commandType: ShoppingCommandType.UpdateItem, ...data }, ctx),
    ),
  );
