import { describe, expect, test } from "vitest";

import {
  changeListItem,
  checkListItem,
  createListItem,
  renameListItem,
  uncheckListItem,
} from "./list-item";
import { createPurchaseRecord } from "./purchase-record";

const base = () =>
  createListItem({
    id: "item-1",
    roomId: "room-1",
    productId: null,
    name: "  牛乳 ",
    quantity: 2,
    category: "food",
    createdBy: "user-1",
  });

describe("createListItem", () => {
  test("creates an unchecked item with a normalized key", () => {
    expect(base()).toEqual({
      id: "item-1",
      roomId: "room-1",
      productId: null,
      name: "牛乳",
      nameKey: "牛乳",
      quantity: 2,
      category: "food",
      status: "unchecked",
      checkedAt: null,
      checkedBy: null,
      createdBy: "user-1",
      version: 1,
    });
  });
});

describe("checkListItem / uncheckListItem", () => {
  test("check records who and when, and bumps the version", () => {
    const checked = checkListItem(base(), "user-2", "2026-10-01T00:00:00.000Z");
    expect(checked).toMatchObject({
      status: "checked",
      checkedAt: "2026-10-01T00:00:00.000Z",
      checkedBy: "user-2",
      version: 2,
    });
  });

  test("check is idempotent", () => {
    const checked = checkListItem(base(), "user-2", "2026-10-01T00:00:00.000Z");
    expect(checkListItem(checked, "user-1", "2026-10-02T00:00:00.000Z")).toBe(checked);
  });

  test("uncheck clears the check info", () => {
    const checked = checkListItem(base(), "user-2", "2026-10-01T00:00:00.000Z");
    expect(uncheckListItem(checked)).toMatchObject({
      status: "unchecked",
      checkedAt: null,
      checkedBy: null,
      version: 3,
    });
  });

  test("uncheck is idempotent", () => {
    const item = base();
    expect(uncheckListItem(item)).toBe(item);
  });
});

describe("changeListItem / renameListItem", () => {
  test("returns the same item when nothing changes", () => {
    const item = base();
    expect(changeListItem(item, { quantity: 2, category: "food" })).toBe(item);
  });

  test("changes quantity and category", () => {
    expect(changeListItem(base(), { quantity: 5, category: "daily" })).toMatchObject({
      quantity: 5,
      category: "daily",
      version: 2,
    });
  });

  test("rename updates the normalized key", () => {
    expect(renameListItem(base(), " ＭＩＬＫ ")).toMatchObject({
      name: "ＭＩＬＫ",
      nameKey: "milk",
    });
  });
});

describe("createPurchaseRecord", () => {
  test("snapshots the checked item", () => {
    const checked = checkListItem(base(), "user-2", "2026-10-01T00:00:00.000Z");
    expect(createPurchaseRecord("rec-1", checked)).toEqual({
      id: "rec-1",
      roomId: "room-1",
      listItemId: "item-1",
      productId: null,
      productName: "牛乳",
      quantity: 2,
      purchasedAt: "2026-10-01T00:00:00.000Z",
      purchasedBy: "user-2",
    });
  });

  test("rejects an unchecked item", () => {
    expect(() => createPurchaseRecord("rec-1", base())).toThrow();
  });
});
