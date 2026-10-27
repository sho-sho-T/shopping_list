import { createProtectedContext, createPublicContext } from "@contracts/shared-kernel/server";
import type { Context } from "@contracts/shared-kernel/server";
import { ShoppingCommandType } from "@contracts/shopping-public";
import type { ShoppingCommand } from "@contracts/shopping-public";
import type {
  ListItem,
  ListItemRepository,
  Product,
  ProductRepository,
  PurchaseRecord,
} from "@modules/shopping-write-model";
import { describe, expect, test } from "vitest";

import { ShoppingCommandBusImpl } from "../shopping-command-bus-impl";
import {
  AddItemHandler,
  AddProductToListHandler,
  CheckItemHandler,
  ClearCheckedItemsHandler,
  RemoveItemHandler,
  UncheckItemHandler,
  UpdateItemHandler,
} from "./item-handlers";
import {
  HideProductHandler,
  SetProductCycleHandler,
  SnoozePredictionHandler,
  UnhideProductHandler,
  UpdateProductHandler,
} from "./product-handlers";

class InMemoryProducts implements ProductRepository {
  readonly rows = new Map<string, Product>();
  async findById(roomId: string, id: string) {
    const p = this.rows.get(id);
    return p?.roomId === roomId ? p : undefined;
  }
  async findByNameKey(roomId: string, nameKey: string) {
    return [...this.rows.values()].find((p) => p.roomId === roomId && p.nameKey === nameKey);
  }
  async save(product: Product) {
    this.rows.set(product.id, product);
  }
}

class InMemoryItems implements ListItemRepository {
  readonly rows = new Map<string, ListItem>();
  readonly records: PurchaseRecord[] = [];
  readonly cancelled: string[] = [];
  async findById(roomId: string, id: string) {
    const i = this.rows.get(id);
    return i?.roomId === roomId ? i : undefined;
  }
  async findByNameKey(roomId: string, nameKey: string) {
    return [...this.rows.values()].find((i) => i.roomId === roomId && i.nameKey === nameKey);
  }
  async insert(item: ListItem) {
    if (await this.findByNameKey(item.roomId, item.nameKey)) return false;
    this.rows.set(item.id, item);
    return true;
  }
  async update(item: ListItem) {
    this.rows.set(item.id, item);
  }
  async delete(roomId: string, id: string) {
    const item = await this.findById(roomId, id);
    if (!item) return false;
    return this.rows.delete(id);
  }
  async deleteChecked(roomId: string) {
    const checked = [...this.rows.values()].filter(
      (i) => i.roomId === roomId && i.status === "checked",
    );
    checked.forEach((i) => this.rows.delete(i.id));
    return checked.length;
  }
  async saveCheck(checked: ListItem, record: PurchaseRecord) {
    this.rows.set(checked.id, checked);
    this.records.push(record);
  }
  async saveUncheck(unchecked: ListItem) {
    this.rows.set(unchecked.id, unchecked);
    this.cancelled.push(unchecked.id);
  }
}

const ctx = createProtectedContext("user-a", "room-1");
const NOW = new Date("2026-10-01T00:00:00.000Z");

function setup() {
  const products = new InMemoryProducts();
  const items = new InMemoryItems();
  const clock = () => NOW;
  const bus = new ShoppingCommandBusImpl({
    addItem: new AddItemHandler(products, items),
    addProductToList: new AddProductToListHandler(products, items),
    checkItem: new CheckItemHandler(items, clock),
    uncheckItem: new UncheckItemHandler(items, clock),
    removeItem: new RemoveItemHandler(items),
    clearCheckedItems: new ClearCheckedItemsHandler(items),
    updateItem: new UpdateItemHandler(products, items),
    updateProduct: new UpdateProductHandler(products, items),
    setProductCycle: new SetProductCycleHandler(products),
    hideProduct: new HideProductHandler(products),
    unhideProduct: new UnhideProductHandler(products),
    snoozePrediction: new SnoozePredictionHandler(products, clock),
  });
  const run = (command: ShoppingCommand, context: Context = ctx) => bus.execute(command, context);
  const add = (name: string, extra: Record<string, unknown> = {}) =>
    run({ commandType: ShoppingCommandType.AddItem, name, ...extra });
  const itemByName = (name: string) => [...items.rows.values()].find((i) => i.name === name)!;
  const productByName = (name: string) => [...products.rows.values()].find((p) => p.name === name)!;
  return { products, items, run, add, itemByName, productByName };
}

describe("authorization", () => {
  test("rejects a public context", async () => {
    const { add, run } = setup();
    const result = await run(
      { commandType: ShoppingCommandType.AddItem, name: "牛乳" },
      createPublicContext(),
    );
    expect(result.isErr()).toBe(true);
    expect(result._unsafeUnwrapErr().tag).toBe("ShoppingUnauthorized");
    void add;
  });
});

describe("AddItem", () => {
  test("adds a one-off item with defaults and no product", async () => {
    const { add, items, products } = setup();
    expect((await add("電池")).isOk()).toBe(true);
    expect([...items.rows.values()]).toEqual([
      expect.objectContaining({
        name: "電池",
        quantity: 1,
        category: "uncategorized",
        productId: null,
        roomId: "room-1",
        createdBy: "user-a",
      }),
    ]);
    expect(products.rows.size).toBe(0);
  });

  test("saves a product when asked and links the item", async () => {
    const { add, itemByName, productByName } = setup();
    await add("牛乳", { saveAsProduct: true, category: "food", quantity: 2 });
    expect(productByName("牛乳")).toMatchObject({ category: "food", cycleMode: "auto" });
    expect(itemByName("牛乳")).toMatchObject({
      productId: productByName("牛乳").id,
      quantity: 2,
      category: "food",
    });
  });

  test("does not add the same name twice (normalized)", async () => {
    const { add, items } = setup();
    await add("Milk");
    await add(" ＭＩＬＫ ");
    expect(items.rows.size).toBe(1);
  });

  test("a name matching a saved product inherits its category and links to it", async () => {
    const { add, run, items, itemByName, productByName } = setup();
    await add("牛乳", { saveAsProduct: true, category: "food" });
    // チェック → クリアしてリストから外す
    await run({ commandType: ShoppingCommandType.CheckItem, itemId: itemByName("牛乳").id });
    await run({ commandType: ShoppingCommandType.ClearCheckedItems });
    expect(items.rows.size).toBe(0);

    await add("牛乳");
    expect(itemByName("牛乳")).toMatchObject({
      category: "food",
      productId: productByName("牛乳").id,
      quantity: 1,
    });
  });

  test("a hidden product is ignored unless saveAsProduct is on, which unhides it", async () => {
    const { add, run, items, products, productByName } = setup();
    await add("牛乳", { saveAsProduct: true });
    await run({ commandType: ShoppingCommandType.ClearCheckedItems });
    items.rows.clear();
    const id = productByName("牛乳").id;
    await run({ commandType: ShoppingCommandType.HideProduct, productId: id });

    await add("牛乳");
    expect([...items.rows.values()][0]!.productId).toBeNull();
    expect(products.rows.get(id)!.hidden).toBe(true);

    items.rows.clear();
    await add("牛乳", { saveAsProduct: true });
    expect(products.rows.get(id)!.hidden).toBe(false);
    expect([...items.rows.values()][0]!.productId).toBe(id);
  });

  test("links an existing one-off item when the same name is saved as a product", async () => {
    const { add, itemByName, productByName, items } = setup();
    await add("牛乳");
    await add("牛乳", { saveAsProduct: true });
    expect(items.rows.size).toBe(1);
    expect(itemByName("牛乳").productId).toBe(productByName("牛乳").id);
  });
});

describe("AddProductToList", () => {
  test("adds with quantity 1 and the saved category, without duplicating", async () => {
    const { add, run, items, productByName } = setup();
    await add("牛乳", { saveAsProduct: true, category: "food", quantity: 3 });
    items.rows.clear();
    const productId = productByName("牛乳").id;

    await run({ commandType: ShoppingCommandType.AddProductToList, productId });
    await run({ commandType: ShoppingCommandType.AddProductToList, productId });

    expect([...items.rows.values()]).toEqual([
      expect.objectContaining({ productId, quantity: 1, category: "food", status: "unchecked" }),
    ]);
  });

  test("fails for a hidden or unknown product", async () => {
    const { run } = setup();
    const result = await run({
      commandType: ShoppingCommandType.AddProductToList,
      productId: "00000000-0000-4000-8000-000000000000",
    });
    expect(result._unsafeUnwrapErr().tag).toBe("ProductNotFound");
  });
});

describe("CheckItem / UncheckItem", () => {
  test("check records a purchase; repeating is a no-op", async () => {
    const { add, run, items, itemByName } = setup();
    await add("牛乳", { quantity: 2 });
    const itemId = itemByName("牛乳").id;

    await run({ commandType: ShoppingCommandType.CheckItem, itemId });
    await run({ commandType: ShoppingCommandType.CheckItem, itemId });

    expect(items.records).toEqual([
      expect.objectContaining({
        listItemId: itemId,
        quantity: 2,
        purchasedBy: "user-a",
        purchasedAt: NOW.toISOString(),
      }),
    ]);
    expect(itemByName("牛乳").status).toBe("checked");
  });

  test("uncheck cancels the record; unchecking an unchecked item is a no-op", async () => {
    const { add, run, items, itemByName } = setup();
    await add("牛乳");
    const itemId = itemByName("牛乳").id;
    await run({ commandType: ShoppingCommandType.UncheckItem, itemId });
    expect(items.cancelled).toEqual([]);

    await run({ commandType: ShoppingCommandType.CheckItem, itemId });
    await run({ commandType: ShoppingCommandType.UncheckItem, itemId });
    expect(items.cancelled).toEqual([itemId]);
    expect(itemByName("牛乳").status).toBe("unchecked");
  });

  test("fails for an unknown item or one in another room", async () => {
    const { add, run, itemByName } = setup();
    await add("牛乳");
    const other = createProtectedContext("user-x", "room-2");
    const result = await run(
      { commandType: ShoppingCommandType.CheckItem, itemId: itemByName("牛乳").id },
      other,
    );
    expect(result._unsafeUnwrapErr().tag).toBe("ItemNotFound");
  });
});

describe("RemoveItem / ClearCheckedItems", () => {
  test("removes unchecked items without creating a purchase", async () => {
    const { add, run, items, itemByName } = setup();
    await add("牛乳");
    await run({ commandType: ShoppingCommandType.RemoveItem, itemId: itemByName("牛乳").id });
    expect(items.rows.size).toBe(0);
    expect(items.records).toEqual([]);
  });

  test("removes a checked item and keeps its purchase", async () => {
    const { add, run, items, itemByName } = setup();
    await add("牛乳");
    const itemId = itemByName("牛乳").id;
    await run({ commandType: ShoppingCommandType.CheckItem, itemId });
    const result = await run({ commandType: ShoppingCommandType.RemoveItem, itemId });
    expect(result.isOk()).toBe(true);
    expect(items.rows.size).toBe(0);
    expect(items.records).toHaveLength(1);
  });

  test("clear removes only checked items and keeps purchases", async () => {
    const { add, run, items, itemByName } = setup();
    await add("牛乳");
    await add("卵");
    await run({ commandType: ShoppingCommandType.CheckItem, itemId: itemByName("牛乳").id });
    await run({ commandType: ShoppingCommandType.ClearCheckedItems });
    expect([...items.rows.values()].map((i) => i.name)).toEqual(["卵"]);
    expect(items.records).toHaveLength(1);
  });
});

describe("UpdateItem", () => {
  test("changes quantity and carries the category over to the product", async () => {
    const { add, run, itemByName, productByName } = setup();
    await add("牛乳", { saveAsProduct: true });
    await run({
      commandType: ShoppingCommandType.UpdateItem,
      itemId: itemByName("牛乳").id,
      quantity: 4,
      category: "food",
    });
    expect(itemByName("牛乳")).toMatchObject({ quantity: 4, category: "food" });
    expect(productByName("牛乳").category).toBe("food");
  });
});

describe("product commands", () => {
  test("rename updates the list item and rejects duplicates", async () => {
    const { add, run, itemByName, productByName } = setup();
    await add("牛乳", { saveAsProduct: true });
    await add("卵", { saveAsProduct: true });
    const milkId = productByName("牛乳").id;

    const dup = await run({
      commandType: ShoppingCommandType.UpdateProduct,
      productId: milkId,
      name: "卵",
    });
    expect(dup._unsafeUnwrapErr().tag).toBe("DuplicateName");

    await run({
      commandType: ShoppingCommandType.UpdateProduct,
      productId: milkId,
      name: "低脂肪乳",
    });
    expect(productByName("低脂肪乳").nameKey).toBe("低脂肪乳");
    expect(itemByName("低脂肪乳").productId).toBe(milkId);
  });

  test("sets the manual cycle and returns to auto", async () => {
    const { add, run, productByName } = setup();
    await add("牛乳", { saveAsProduct: true });
    const productId = productByName("牛乳").id;
    await run({
      commandType: ShoppingCommandType.SetProductCycle,
      productId,
      mode: "manual",
      manualCycleDays: 10,
    });
    expect(productByName("牛乳")).toMatchObject({ cycleMode: "manual", manualCycleDays: 10 });
    await run({ commandType: ShoppingCommandType.SetProductCycle, productId, mode: "auto" });
    expect(productByName("牛乳")).toMatchObject({ cycleMode: "auto", manualCycleDays: null });
  });

  test("snooze defers by 7 days without touching anything else", async () => {
    const { add, run, items, productByName } = setup();
    await add("牛乳", { saveAsProduct: true });
    await run({
      commandType: ShoppingCommandType.SnoozePrediction,
      productId: productByName("牛乳").id,
    });
    expect(productByName("牛乳").snoozedUntil).toBe("2026-10-08T00:00:00.000Z");
    expect(items.records).toEqual([]);
  });
});
