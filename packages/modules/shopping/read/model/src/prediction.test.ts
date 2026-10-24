import { describe, expect, test } from "vitest";

import {
  computePrediction,
  computePredictions,
  estimateCycleDays,
  toJstDayNumber,
} from "./prediction";
import type { PredictionSource } from "./prediction";

// 日本時間の正午（UTC では 03:00）
const jst = (date: string) => `${date}T03:00:00.000Z`;

const source = (overrides: Partial<PredictionSource> = {}): PredictionSource => ({
  productId: "p-1",
  name: "牛乳",
  category: "food",
  cycleMode: "auto",
  manualCycleDays: null,
  snoozedUntil: null,
  purchasedAt: [jst("2026-10-01"), jst("2026-10-08"), jst("2026-10-16")],
  ...overrides,
});

describe("toJstDayNumber", () => {
  test("uses the Japan calendar date", () => {
    // UTC 15:00 は日本では翌日 0:00
    expect(toJstDayNumber("2026-10-01T14:59:59.000Z")).toBe(toJstDayNumber("2026-10-01T00:00:00Z"));
    expect(toJstDayNumber("2026-10-01T15:00:00.000Z")).toBe(
      toJstDayNumber("2026-10-01T00:00:00Z") + 1,
    );
  });
});

describe("estimateCycleDays", () => {
  test("averages the purchase intervals (10/1, 10/8, 10/16 -> 7.5 days)", () => {
    expect(estimateCycleDays(source().purchasedAt)).toBe(7.5);
  });

  test("is null with fewer than two purchase days", () => {
    expect(estimateCycleDays([jst("2026-10-01")])).toBeNull();
    expect(estimateCycleDays([])).toBeNull();
  });

  test("counts purchases on the same day once", () => {
    const purchasedAt = ["2026-10-01T01:00:00.000Z", "2026-10-01T05:00:00.000Z", jst("2026-10-08")];
    expect(estimateCycleDays(purchasedAt)).toBe(7);
  });
});

describe("computePrediction", () => {
  const purchasedAt = [jst("2026-09-21"), jst("2026-10-01")]; // 周期 10 日

  test("shows when 80% of the cycle has elapsed (exactly 8 of 10 days)", () => {
    const result = computePrediction(source({ purchasedAt }), new Date(jst("2026-10-09")));
    expect(result).toMatchObject({
      productId: "p-1",
      daysSinceLastPurchase: 8,
      cycleDays: 10,
      cycleMode: "auto",
      ratio: 0.8,
    });
  });

  test("does not show before 80%", () => {
    expect(computePrediction(source({ purchasedAt }), new Date(jst("2026-10-08")))).toBeNull();
  });

  test("shows overdue products with a ratio above 1", () => {
    const result = computePrediction(source({ purchasedAt }), new Date(jst("2026-10-21")));
    expect(result?.ratio).toBe(2);
  });

  test("auto mode needs two or more purchase days", () => {
    expect(
      computePrediction(source({ purchasedAt: [jst("2026-09-01")] }), new Date(jst("2026-10-21"))),
    ).toBeNull();
  });

  test("manual mode works with a single purchase and takes priority", () => {
    const result = computePrediction(
      source({ cycleMode: "manual", manualCycleDays: 5, purchasedAt: [jst("2026-10-01")] }),
      new Date(jst("2026-10-05")),
    );
    expect(result).toMatchObject({ cycleDays: 5, cycleMode: "manual", daysSinceLastPurchase: 4 });
  });

  test("manual mode overrides the estimate", () => {
    // 推定は 7.5 日だが、手動 30 日なので 10/20（前回から 4 日）はまだ表示しない
    expect(
      computePrediction(
        source({ cycleMode: "manual", manualCycleDays: 30 }),
        new Date(jst("2026-10-20")),
      ),
    ).toBeNull();
  });

  test("manual mode without purchases is not predicted", () => {
    expect(
      computePrediction(
        source({ cycleMode: "manual", manualCycleDays: 5, purchasedAt: [] }),
        new Date(jst("2026-10-20")),
      ),
    ).toBeNull();
  });

  test("hides while snoozed and re-evaluates after the snooze ends", () => {
    const snoozed = source({ purchasedAt, snoozedUntil: "2026-10-16T00:00:00.000Z" });
    expect(computePrediction(snoozed, new Date("2026-10-15T23:59:59.000Z"))).toBeNull();
    expect(computePrediction(snoozed, new Date("2026-10-16T00:00:00.000Z"))).not.toBeNull();
  });

  test("measures elapsed days by the Japan calendar day", () => {
    // 前回購入: JST 10/1 23:30、現在: JST 10/9 00:10 → 暦日では 8 日
    const result = computePrediction(
      source({ purchasedAt: [jst("2026-09-21"), "2026-10-01T14:30:00.000Z"] }),
      new Date("2026-10-08T15:10:00.000Z"),
    );
    expect(result?.daysSinceLastPurchase).toBe(8);
  });
});

describe("computePredictions", () => {
  test("sorts by ratio descending, then by name", () => {
    const now = new Date(jst("2026-10-30"));
    const result = computePredictions(
      [
        source({
          productId: "c",
          name: "パン",
          purchasedAt: [jst("2026-10-20"), jst("2026-10-25")],
        }),
        source({
          productId: "b",
          name: "洗剤",
          purchasedAt: [jst("2026-10-01"), jst("2026-10-11")],
        }),
        source({ productId: "a", name: "卵", purchasedAt: [jst("2026-10-01"), jst("2026-10-11")] }),
        source({ productId: "d", name: "塩", purchasedAt: [jst("2026-10-28"), jst("2026-10-29")] }),
      ],
      now,
    );
    // a, b: 19日 / 10日 = 1.9、c, d: 経過率 1（同率は名前の文字コード順）
    expect(result.map((p) => p.productId)).toEqual(["a", "b", "c", "d"]);
  });
});
