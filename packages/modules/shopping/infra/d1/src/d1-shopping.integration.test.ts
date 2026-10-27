import { OptimisticLockError } from "@contracts/shared-kernel/public";
import { computePredictions } from "@modules/shopping-read-model";
import {
  checkListItem,
  createListItem,
  createProduct,
  createPurchaseRecord,
  uncheckListItem,
} from "@modules/shopping-write-model";
import { createD1Database, purchaseRecordsTable } from "@platform/db-d1";
import { describe, expect, it } from "vitest";

import { D1ListItemRepository, D1ProductRepository, D1ShoppingReadModelStore } from "./index";
import { setupTestContext } from "./test-helpers";

const { getContext } = setupTestContext();

const ROOM = "room-1";
const OTHER_ROOM = "room-2";

function setup() {
  const db = createD1Database(getContext().env.DB);
  return {
    db,
    products: new D1ProductRepository(db),
    items: new D1ListItemRepository(db),
    store: new D1ShoppingReadModelStore(db),
  };
}

const newItem = (
  id: string,
  name: string,
  overrides: Partial<Parameters<typeof createListItem>[0]> = {},
) =>
  createListItem({
    id,
    roomId: ROOM,
    productId: null,
    name,
    quantity: 1,
    category: "uncategorized",
    createdBy: "user-a",
    ...overrides,
  });

async function activeRecords(db: ReturnType<typeof createD1Database>) {
  return (await db.select().from(purchaseRecordsTable)).filter((r) => r.cancelledAt === null);
}

describe("list items", () => {
  it("does not insert the same name twice in a room, but allows it in another room", async () => {
    const { items } = setup();

    expect(await items.insert(newItem("i1", "牛乳"))).toBe(true);
    expect(await items.insert(newItem("i2", "ぎゅうにゅう".replace(/.*/, "牛乳")))).toBe(false);
    expect(await items.insert(newItem("i3", "牛乳", { roomId: OTHER_ROOM }))).toBe(true);
  });

  it("scopes lookups to the room", async () => {
    const { items } = setup();
    await items.insert(newItem("i1", "牛乳"));

    expect(await items.findById(ROOM, "i1")).toBeDefined();
    expect(await items.findById(OTHER_ROOM, "i1")).toBeUndefined();
    expect(await items.findByNameKey(OTHER_ROOM, "牛乳")).toBeUndefined();
  });

  it("throws OptimisticLockError on a stale update", async () => {
    const { items } = setup();
    const item = newItem("i1", "牛乳");
    await items.insert(item);

    await items.update({ ...item, quantity: 3, version: 2 });
    await expect(items.update({ ...item, quantity: 5, version: 2 })).rejects.toBeInstanceOf(
      OptimisticLockError,
    );
  });

  it("deletes items one by one regardless of status, and checked ones in bulk", async () => {
    const { items } = setup();
    const a = newItem("i1", "牛乳");
    const b = newItem("i2", "卵");
    await items.insert(a);
    await items.insert(b);
    const checked = checkListItem(b, "user-a", "2026-10-01T00:00:00.000Z");
    await items.saveCheck(checked, createPurchaseRecord("r2", checked));

    expect(await items.delete(OTHER_ROOM, "i1")).toBe(false);
    expect(await items.delete(ROOM, "i1")).toBe(true);
    expect(await items.delete(ROOM, "i1")).toBe(false);
    // チェック済みも1件ずつ削除でき、購入履歴は残る
    expect(await items.delete(ROOM, "i2")).toBe(true);
    expect(await items.findById(ROOM, "i2")).toBeUndefined();

    const c = newItem("i3", "パン");
    await items.insert(c);
    const checkedC = checkListItem(c, "user-a", "2026-10-02T00:00:00.000Z");
    await items.saveCheck(checkedC, createPurchaseRecord("r3", checkedC));
    expect(await items.deleteChecked(OTHER_ROOM)).toBe(0);
    expect(await items.deleteChecked(ROOM)).toBe(1);
  });
});

describe("check / uncheck", () => {
  it("creates exactly one purchase record even when checked concurrently", async () => {
    const { db, items } = setup();
    const item = newItem("i1", "牛乳", { quantity: 2 });
    await items.insert(item);

    const byA = checkListItem(item, "user-a", "2026-10-01T10:00:00.000Z");
    const byB = checkListItem(item, "user-b", "2026-10-01T10:00:00.001Z");
    await Promise.all([
      items.saveCheck(byA, createPurchaseRecord("r-a", byA)),
      items.saveCheck(byB, createPurchaseRecord("r-b", byB)),
    ]);

    const records = await activeRecords(db);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ listItemId: "i1", quantity: 2, roomId: ROOM });
    const stored = await items.findById(ROOM, "i1");
    expect(stored?.status).toBe("checked");
    expect(stored?.checkedBy).toBe(records[0]!.purchasedBy);
  });

  it("checking an already checked item does not add a second record", async () => {
    const { db, items } = setup();
    const item = newItem("i1", "牛乳");
    await items.insert(item);
    const checked = checkListItem(item, "user-a", "2026-10-01T10:00:00.000Z");
    await items.saveCheck(checked, createPurchaseRecord("r1", checked));
    await items.saveCheck(checked, createPurchaseRecord("r2", checked));

    expect(await activeRecords(db)).toHaveLength(1);
  });

  it("uncheck cancels only the matching record and a re-check creates a new one", async () => {
    const { db, items } = setup();
    const milk = newItem("i1", "牛乳");
    const eggs = newItem("i2", "卵");
    await items.insert(milk);
    await items.insert(eggs);
    const milkChecked = checkListItem(milk, "user-a", "2026-10-01T10:00:00.000Z");
    const eggsChecked = checkListItem(eggs, "user-a", "2026-10-01T10:05:00.000Z");
    await items.saveCheck(milkChecked, createPurchaseRecord("r1", milkChecked));
    await items.saveCheck(eggsChecked, createPurchaseRecord("r2", eggsChecked));

    await items.saveUncheck(uncheckListItem(milkChecked), "2026-10-01T10:10:00.000Z");

    expect((await activeRecords(db)).map((r) => r.listItemId)).toEqual(["i2"]);
    expect((await items.findById(ROOM, "i1"))?.status).toBe("unchecked");

    const again = checkListItem(milk, "user-b", "2026-10-01T11:00:00.000Z");
    await items.saveCheck(again, createPurchaseRecord("r3", again));
    expect((await activeRecords(db)).map((r) => r.listItemId).sort()).toEqual(["i1", "i2"]);
  });

  it("keeps purchase records when checked items are cleared", async () => {
    const { db, items } = setup();
    const item = newItem("i1", "牛乳");
    await items.insert(item);
    const checked = checkListItem(item, "user-a", "2026-10-01T10:00:00.000Z");
    await items.saveCheck(checked, createPurchaseRecord("r1", checked));

    await items.deleteChecked(ROOM);

    expect(await activeRecords(db)).toHaveLength(1);
  });

  it("clears the snooze of the product when its item is checked", async () => {
    const { products, items } = setup();
    const product = {
      ...createProduct({ id: "p1", roomId: ROOM, name: "牛乳", category: "food" }),
    };
    await products.save(product);
    await products.save({ ...product, snoozedUntil: "2026-10-08T00:00:00.000Z", version: 2 });
    const item = newItem("i1", "牛乳", { productId: "p1" });
    await items.insert(item);

    const checked = checkListItem(item, "user-a", "2026-10-02T00:00:00.000Z");
    await items.saveCheck(checked, createPurchaseRecord("r1", checked));

    expect((await products.findById(ROOM, "p1"))?.snoozedUntil).toBeNull();
  });
});

describe("read model", () => {
  it("lists products with the onList flag and hides hidden ones by default", async () => {
    const { products, items, store } = setup();
    const milk = createProduct({ id: "p1", roomId: ROOM, name: "牛乳", category: "food" });
    const soap = createProduct({ id: "p2", roomId: ROOM, name: "石鹸", category: "daily" });
    await products.save(milk);
    await products.save(soap);
    await products.save({ ...soap, hidden: true, version: 2 });
    await items.insert(newItem("i1", "牛乳", { productId: "p1" }));

    expect(await store.listProducts(ROOM, false)).toEqual([
      expect.objectContaining({ id: "p1", onList: true, hidden: false }),
    ]);
    expect((await store.listProducts(ROOM, true)).map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(await store.listProducts(OTHER_ROOM, true)).toEqual([]);
  });

  it("builds prediction sources without listed/hidden products and cancelled purchases", async () => {
    const { products, items, store } = setup();
    for (const [id, name] of [
      ["p1", "牛乳"],
      ["p2", "卵"],
      ["p3", "洗剤"],
    ] as const) {
      await products.save(createProduct({ id, roomId: ROOM, name, category: "food" }));
    }
    const hidden = (await products.findById(ROOM, "p3"))!;
    await products.save({ ...hidden, hidden: true, version: 2 });

    // p1: 2回購入（1回は取り消し）, p2: リストに掲載中
    const buy = async (id: string, name: string, productId: string, at: string) => {
      const item = newItem(id, name, { productId });
      await items.insert(item);
      const checked = checkListItem(item, "user-a", at);
      await items.saveCheck(checked, createPurchaseRecord(`rec-${id}`, checked));
      return checked;
    };
    await buy("i1", "牛乳", "p1", "2026-10-01T00:00:00.000Z");
    const cancelled = await buy("i1b", "牛乳 別", "p1", "2026-10-05T00:00:00.000Z");
    await items.saveUncheck(uncheckListItem(cancelled), "2026-10-05T01:00:00.000Z");
    await items.insert(newItem("i2", "卵", { productId: "p2" }));
    // 牛乳はリストから外して（チェック済みクリア・未チェック削除）予測対象にする
    await items.deleteChecked(ROOM);
    await items.delete(ROOM, "i1b");

    const sources = await store.getPredictionSources(ROOM);
    expect(sources.map((s) => s.productId)).toEqual(["p1"]);
    expect(sources[0]!.purchasedAt).toEqual(["2026-10-01T00:00:00.000Z"]);
    expect(computePredictions(sources, new Date("2026-12-01T00:00:00.000Z"))).toEqual([]);
  });

  it("returns the product detail with purchases, newest first", async () => {
    const { products, items, store } = setup();
    await products.save(createProduct({ id: "p1", roomId: ROOM, name: "牛乳", category: "food" }));
    for (const [id, at] of [
      ["a", "2026-10-01T00:00:00.000Z"],
      ["b", "2026-10-08T00:00:00.000Z"],
    ] as const) {
      const item = newItem(id, `牛乳${id}`, { productId: "p1", quantity: id === "a" ? 1 : 3 });
      await items.insert(item);
      const checked = checkListItem(item, "user-a", at);
      await items.saveCheck(checked, createPurchaseRecord(`rec-${id}`, checked));
    }

    const detail = await store.getProductDetail(ROOM, "p1");
    expect(detail?.purchases.map((p) => p.quantity)).toEqual([3, 1]);
    expect(await store.getProductDetail(OTHER_ROOM, "p1")).toBeUndefined();
  });
});
