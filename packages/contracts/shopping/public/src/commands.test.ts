import { describe, expect, test } from "vitest";

import { AddItemInputSchema, SetProductCycleInputSchema, UpdateItemInputSchema } from "./commands";

const id = "00000000-0000-4000-8000-000000000001";

describe("AddItemInputSchema", () => {
  test("accepts only a name", () => {
    expect(AddItemInputSchema.parse({ name: "  牛乳 " })).toEqual({ name: "牛乳" });
  });

  test("rejects an empty or too long name", () => {
    expect(AddItemInputSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(AddItemInputSchema.safeParse({ name: "あ".repeat(51) }).success).toBe(false);
  });

  test("rejects an invalid quantity or category", () => {
    expect(AddItemInputSchema.safeParse({ name: "牛乳", quantity: 0 }).success).toBe(false);
    expect(AddItemInputSchema.safeParse({ name: "牛乳", quantity: 100 }).success).toBe(false);
    expect(AddItemInputSchema.safeParse({ name: "牛乳", quantity: 1.5 }).success).toBe(false);
    expect(AddItemInputSchema.safeParse({ name: "牛乳", category: "drink" }).success).toBe(false);
  });

  test("accepts the fixed categories", () => {
    for (const category of ["food", "daily", "other", "uncategorized"]) {
      expect(AddItemInputSchema.safeParse({ name: "牛乳", category }).success).toBe(true);
    }
  });
});

describe("UpdateItemInputSchema", () => {
  test("requires a uuid item id", () => {
    expect(UpdateItemInputSchema.safeParse({ itemId: "x", quantity: 2 }).success).toBe(false);
    expect(UpdateItemInputSchema.safeParse({ itemId: id, quantity: 2 }).success).toBe(true);
  });
});

describe("SetProductCycleInputSchema", () => {
  test("auto does not need days", () => {
    expect(SetProductCycleInputSchema.safeParse({ productId: id, mode: "auto" }).success).toBe(
      true,
    );
  });

  test("manual needs days between 1 and 365", () => {
    const manual = (manualCycleDays?: number) =>
      SetProductCycleInputSchema.safeParse({ productId: id, mode: "manual", manualCycleDays });
    expect(manual().success).toBe(false);
    expect(manual(0).success).toBe(false);
    expect(manual(366).success).toBe(false);
    expect(manual(7).success).toBe(true);
  });
});
