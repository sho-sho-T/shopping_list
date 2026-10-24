import type { Context } from "@contracts/shared-kernel/server";
import {
  DEFAULT_CATEGORY,
  InvalidItemStateError,
  ItemNotFoundError,
  ProductNotFoundError,
} from "@contracts/shopping-public";
import type {
  AddItemCommand,
  AddProductToListCommand,
  CheckItemCommand,
  ClearCheckedItemsCommand,
  RemoveItemCommand,
  UncheckItemCommand,
  UpdateItemCommand,
} from "@contracts/shopping-public";
import type { ShoppingError } from "@contracts/shopping-public";
import {
  changeListItem,
  changeProductCategory,
  checkListItem,
  createListItem,
  createProduct,
  createPurchaseRecord,
  linkListItemToProduct,
  normalizeName,
  uncheckListItem,
  unhideProduct,
} from "@modules/shopping-write-model";
import type { ListItemRepository, Product, ProductRepository } from "@modules/shopping-write-model";
import type { ResultAsync } from "neverthrow";
import { v7 as uuidv7 } from "uuid";

import { failure, handle, success, systemClock } from "./shared";
import type { Clock } from "./shared";

type Result_ = ResultAsync<void, ShoppingError>;

export class AddItemHandler {
  constructor(
    private readonly products: ProductRepository,
    private readonly items: ListItemRepository,
  ) {}

  execute(command: AddItemCommand, context: Context): Result_ {
    return handle(context, async ({ roomId, userId }) => {
      const nameKey = normalizeName(command.name);
      const saveAsProduct = command.saveAsProduct ?? false;

      // 同名のいつもの商品があれば、候補を選ばなくても紐づける。
      // 非表示の商品は「いつもの商品として保存」した場合のみ再表示して使う。
      let product = await this.products.findByNameKey(roomId, nameKey);
      if (product?.hidden && !saveAsProduct) product = undefined;

      if (product) {
        let next: Product = product.hidden ? unhideProduct(product) : product;
        if (command.category) next = changeProductCategory(next, command.category);
        if (next !== product) await this.products.save(next);
        product = next;
      } else if (saveAsProduct) {
        product = createProduct({
          id: uuidv7(),
          roomId,
          name: command.name,
          category: command.category ?? DEFAULT_CATEGORY,
        });
        await this.products.save(product);
      }

      // 同じ商品を重複して登録しない（未チェック・チェック済み問わず）
      const existing = await this.items.findByNameKey(roomId, nameKey);
      if (existing) {
        if (product && existing.productId === null) {
          await this.items.update(linkListItemToProduct(existing, product.id));
        }
        return success;
      }

      await this.items.insert(
        createListItem({
          id: uuidv7(),
          roomId,
          productId: product?.id ?? null,
          name: product?.name ?? command.name,
          quantity: command.quantity ?? 1,
          category: command.category ?? product?.category ?? DEFAULT_CATEGORY,
          createdBy: userId,
        }),
      );
      return success;
    });
  }
}

export class AddProductToListHandler {
  constructor(
    private readonly products: ProductRepository,
    private readonly items: ListItemRepository,
  ) {}

  execute(command: AddProductToListCommand, context: Context): Result_ {
    return handle(context, async ({ roomId, userId }) => {
      const product = await this.products.findById(roomId, command.productId);
      if (!product || product.hidden) return failure(new ProductNotFoundError(command.productId));

      if (await this.items.findByNameKey(roomId, product.nameKey)) return success;

      await this.items.insert(
        createListItem({
          id: uuidv7(),
          roomId,
          productId: product.id,
          name: product.name,
          quantity: 1,
          category: product.category,
          createdBy: userId,
        }),
      );
      return success;
    });
  }
}

export class CheckItemHandler {
  constructor(
    private readonly items: ListItemRepository,
    private readonly clock: Clock = systemClock,
  ) {}

  execute(command: CheckItemCommand, context: Context): Result_ {
    return handle(context, async ({ roomId, userId }) => {
      const item = await this.items.findById(roomId, command.itemId);
      if (!item) return failure(new ItemNotFoundError(command.itemId));
      if (item.status === "checked") return success;

      const checked = checkListItem(item, userId, this.clock().toISOString());
      await this.items.saveCheck(checked, createPurchaseRecord(uuidv7(), checked));
      return success;
    });
  }
}

export class UncheckItemHandler {
  constructor(
    private readonly items: ListItemRepository,
    private readonly clock: Clock = systemClock,
  ) {}

  execute(command: UncheckItemCommand, context: Context): Result_ {
    return handle(context, async ({ roomId }) => {
      const item = await this.items.findById(roomId, command.itemId);
      if (!item) return failure(new ItemNotFoundError(command.itemId));
      if (item.status === "unchecked") return success;

      await this.items.saveUncheck(uncheckListItem(item), this.clock().toISOString());
      return success;
    });
  }
}

export class RemoveItemHandler {
  constructor(private readonly items: ListItemRepository) {}

  execute(command: RemoveItemCommand, context: Context): Result_ {
    return handle(context, async ({ roomId }) => {
      const item = await this.items.findById(roomId, command.itemId);
      if (!item) return failure(new ItemNotFoundError(command.itemId));
      if (item.status === "checked") {
        return failure(
          new InvalidItemStateError(item.id, "checked items are removed by clearing the list"),
        );
      }
      await this.items.deleteUnchecked(roomId, item.id);
      return success;
    });
  }
}

export class ClearCheckedItemsHandler {
  constructor(private readonly items: ListItemRepository) {}

  execute(_command: ClearCheckedItemsCommand, context: Context): Result_ {
    return handle(context, async ({ roomId }) => {
      await this.items.deleteChecked(roomId);
      return success;
    });
  }
}

export class UpdateItemHandler {
  constructor(
    private readonly products: ProductRepository,
    private readonly items: ListItemRepository,
  ) {}

  execute(command: UpdateItemCommand, context: Context): Result_ {
    return handle(context, async ({ roomId }) => {
      const item = await this.items.findById(roomId, command.itemId);
      if (!item) return failure(new ItemNotFoundError(command.itemId));

      const changed = changeListItem(item, {
        quantity: command.quantity,
        category: command.category,
      });
      if (changed !== item) await this.items.update(changed);

      // いつもの商品のカテゴリーは、最後に使ったものを次回追加時に引き継ぐ
      if (command.category && item.productId) {
        const product = await this.products.findById(roomId, item.productId);
        if (product) {
          const next = changeProductCategory(product, command.category);
          if (next !== product) await this.products.save(next);
        }
      }
      return success;
    });
  }
}
