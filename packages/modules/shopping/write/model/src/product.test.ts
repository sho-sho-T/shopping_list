import { describe, expect, test } from "vitest";

import {
  changeProductCategory,
  createProduct,
  hideProduct,
  renameProduct,
  setProductCycle,
  snoozeProduct,
  unhideProduct,
} from "./product";

const base = () => createProduct({ id: "p-1", roomId: "room-1", name: "牛乳", category: "food" });

describe("product", () => {
  test("is created with the auto cycle mode and visible", () => {
    expect(base()).toMatchObject({
      cycleMode: "auto",
      manualCycleDays: null,
      hidden: false,
      snoozedUntil: null,
      version: 1,
    });
  });

  test("rename updates the key", () => {
    expect(renameProduct(base(), "低脂肪 牛乳")).toMatchObject({
      name: "低脂肪 牛乳",
      nameKey: "低脂肪 牛乳",
      version: 2,
    });
  });

  test("changing to the same category is a no-op", () => {
    const product = base();
    expect(changeProductCategory(product, "food")).toBe(product);
    expect(changeProductCategory(product, "daily")).toMatchObject({
      category: "daily",
      version: 2,
    });
  });

  test("manual cycle requires days; auto clears them", () => {
    const manual = setProductCycle(base(), "manual", 10);
    expect(manual).toMatchObject({ cycleMode: "manual", manualCycleDays: 10 });
    expect(() => setProductCycle(base(), "manual", undefined)).toThrow();
    expect(setProductCycle(manual, "auto", undefined)).toMatchObject({
      cycleMode: "auto",
      manualCycleDays: null,
    });
  });

  test("hide / unhide are idempotent", () => {
    const hidden = hideProduct(base());
    expect(hidden.hidden).toBe(true);
    expect(hideProduct(hidden)).toBe(hidden);
    expect(unhideProduct(hidden).hidden).toBe(false);
    const visible = base();
    expect(unhideProduct(visible)).toBe(visible);
  });

  test("snooze defers by 7 days", () => {
    const snoozed = snoozeProduct(base(), new Date("2026-10-01T00:00:00.000Z"));
    expect(snoozed.snoozedUntil).toBe("2026-10-08T00:00:00.000Z");
  });
});
