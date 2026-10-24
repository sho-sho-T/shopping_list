import type { Context } from "@contracts/shared-kernel/server";
import { ShoppingCommandType, UnknownShoppingCommandError } from "@contracts/shopping-public";
import type { ShoppingCommand, ShoppingError } from "@contracts/shopping-public";
import type { ShoppingCommandBus } from "@contracts/shopping-server";
import { errAsync, type ResultAsync } from "neverthrow";

import type {
  AddItemHandler,
  AddProductToListHandler,
  CheckItemHandler,
  ClearCheckedItemsHandler,
  RemoveItemHandler,
  UncheckItemHandler,
  UpdateItemHandler,
} from "./handlers/item-handlers";
import type {
  HideProductHandler,
  SetProductCycleHandler,
  SnoozePredictionHandler,
  UnhideProductHandler,
  UpdateProductHandler,
} from "./handlers/product-handlers";

export interface ShoppingCommandHandlers {
  readonly addItem: AddItemHandler;
  readonly addProductToList: AddProductToListHandler;
  readonly checkItem: CheckItemHandler;
  readonly uncheckItem: UncheckItemHandler;
  readonly removeItem: RemoveItemHandler;
  readonly clearCheckedItems: ClearCheckedItemsHandler;
  readonly updateItem: UpdateItemHandler;
  readonly updateProduct: UpdateProductHandler;
  readonly setProductCycle: SetProductCycleHandler;
  readonly hideProduct: HideProductHandler;
  readonly unhideProduct: UnhideProductHandler;
  readonly snoozePrediction: SnoozePredictionHandler;
}

export class ShoppingCommandBusImpl implements ShoppingCommandBus {
  constructor(private readonly handlers: ShoppingCommandHandlers) {}

  execute(command: ShoppingCommand, context: Context): ResultAsync<void, ShoppingError> {
    const h = this.handlers;
    switch (command.commandType) {
      case ShoppingCommandType.AddItem:
        return h.addItem.execute(command, context);
      case ShoppingCommandType.AddProductToList:
        return h.addProductToList.execute(command, context);
      case ShoppingCommandType.CheckItem:
        return h.checkItem.execute(command, context);
      case ShoppingCommandType.UncheckItem:
        return h.uncheckItem.execute(command, context);
      case ShoppingCommandType.RemoveItem:
        return h.removeItem.execute(command, context);
      case ShoppingCommandType.ClearCheckedItems:
        return h.clearCheckedItems.execute(command, context);
      case ShoppingCommandType.UpdateItem:
        return h.updateItem.execute(command, context);
      case ShoppingCommandType.UpdateProduct:
        return h.updateProduct.execute(command, context);
      case ShoppingCommandType.SetProductCycle:
        return h.setProductCycle.execute(command, context);
      case ShoppingCommandType.HideProduct:
        return h.hideProduct.execute(command, context);
      case ShoppingCommandType.UnhideProduct:
        return h.unhideProduct.execute(command, context);
      case ShoppingCommandType.SnoozePrediction:
        return h.snoozePrediction.execute(command, context);
      default:
        return errAsync(new UnknownShoppingCommandError((command as ShoppingCommand).commandType));
    }
  }
}
