import type { Context } from "@contracts/shared-kernel/server";
import { DuplicateNameError, ProductNotFoundError } from "@contracts/shopping-public";
import type {
  HideProductCommand,
  SetProductCycleCommand,
  ShoppingError,
  SnoozePredictionCommand,
  UnhideProductCommand,
  UpdateProductCommand,
} from "@contracts/shopping-public";
import {
  changeProductCategory,
  hideProduct,
  normalizeName,
  renameListItem,
  renameProduct,
  setProductCycle,
  snoozeProduct,
  unhideProduct,
} from "@modules/shopping-write-model";
import type { ListItemRepository, Product, ProductRepository } from "@modules/shopping-write-model";
import type { ResultAsync } from "neverthrow";

import { failure, handle, success, systemClock } from "./shared";
import type { Clock } from "./shared";

type Result_ = ResultAsync<void, ShoppingError>;

/** 商品を取得して変換・保存するだけのコマンドの共通処理 */
function transformProduct(
  products: ProductRepository,
  context: Context,
  productId: string,
  transform: (product: Product) => Product,
): Result_ {
  return handle(context, async ({ roomId }) => {
    const product = await products.findById(roomId, productId);
    if (!product) return failure(new ProductNotFoundError(productId));
    const next = transform(product);
    if (next !== product) await products.save(next);
    return success;
  });
}

export class UpdateProductHandler {
  constructor(
    private readonly products: ProductRepository,
    private readonly items: ListItemRepository,
  ) {}

  execute(command: UpdateProductCommand, context: Context): Result_ {
    return handle(context, async ({ roomId }) => {
      const product = await this.products.findById(roomId, command.productId);
      if (!product) return failure(new ProductNotFoundError(command.productId));

      let next = product;
      let renamed = false;

      if (command.name !== undefined && command.name.trim() !== product.name) {
        const nameKey = normalizeName(command.name);
        if (nameKey !== product.nameKey) {
          const sameProduct = await this.products.findByNameKey(roomId, nameKey);
          const sameItem = await this.items.findByNameKey(roomId, nameKey);
          if (sameProduct || (sameItem && sameItem.productId !== product.id)) {
            return failure(new DuplicateNameError(command.name));
          }
        }
        next = renameProduct(next, command.name);
        renamed = true;
      }
      if (command.category) next = changeProductCategory(next, command.category);
      if (next === product) return success;

      await this.products.save(next);

      // リスト上の同じ商品の表示名も揃える
      if (renamed) {
        const item = await this.items.findByNameKey(roomId, product.nameKey);
        if (item?.productId === product.id) {
          await this.items.update(renameListItem(item, next.name));
        }
      }
      return success;
    });
  }
}

export class SetProductCycleHandler {
  constructor(private readonly products: ProductRepository) {}

  execute(command: SetProductCycleCommand, context: Context): Result_ {
    return transformProduct(this.products, context, command.productId, (product) =>
      setProductCycle(product, command.mode, command.manualCycleDays),
    );
  }
}

export class HideProductHandler {
  constructor(private readonly products: ProductRepository) {}

  execute(command: HideProductCommand, context: Context): Result_ {
    return transformProduct(this.products, context, command.productId, hideProduct);
  }
}

export class UnhideProductHandler {
  constructor(private readonly products: ProductRepository) {}

  execute(command: UnhideProductCommand, context: Context): Result_ {
    return transformProduct(this.products, context, command.productId, unhideProduct);
  }
}

export class SnoozePredictionHandler {
  constructor(
    private readonly products: ProductRepository,
    private readonly clock: Clock = systemClock,
  ) {}

  execute(command: SnoozePredictionCommand, context: Context): Result_ {
    return transformProduct(this.products, context, command.productId, (product) =>
      snoozeProduct(product, this.clock()),
    );
  }
}
