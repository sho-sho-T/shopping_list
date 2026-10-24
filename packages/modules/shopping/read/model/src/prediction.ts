import type { Category, CycleMode, PredictionDto } from "@contracts/shopping-public";

/** 購入周期のこの割合が経過したら予測に表示する */
export const PREDICTION_THRESHOLD = 0.8;

const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const EPSILON = 1e-9;

/** 日本時間の暦日を、エポックからの通算日数で表す */
export function toJstDayNumber(date: string | Date): number {
  const time = typeof date === "string" ? Date.parse(date) : date.getTime();
  return Math.floor((time + JST_OFFSET_MS) / DAY_MS);
}

/** 購入日（日本時間）を重複なく昇順に並べる。同じ日の購入は1回として数える */
export function distinctPurchaseDays(purchasedAt: readonly string[]): number[] {
  return [...new Set(purchasedAt.map(toJstDayNumber))].sort((a, b) => a - b);
}

/** 購入間隔の平均（日）。購入日が2日分未満なら null */
export function estimateCycleDays(purchasedAt: readonly string[]): number | null {
  const days = distinctPurchaseDays(purchasedAt);
  if (days.length < 2) return null;
  return (days[days.length - 1]! - days[0]!) / (days.length - 1);
}

export interface PredictionSource {
  readonly productId: string;
  readonly name: string;
  readonly category: Category;
  readonly cycleMode: CycleMode;
  readonly manualCycleDays: number | null;
  readonly snoozedUntil: string | null;
  /** 有効（取り消されていない）購入履歴の購入日時 */
  readonly purchasedAt: readonly string[];
}

/**
 * 予測の表示条件を満たす場合のみ PredictionDto を返す。
 * 買い物リストへの掲載・非表示の除外は呼び出し側（クエリ）で行う。
 */
export function computePrediction(source: PredictionSource, now: Date): PredictionDto | null {
  const days = distinctPurchaseDays(source.purchasedAt);
  if (days.length === 0) return null;

  const manual = source.cycleMode === "manual" && source.manualCycleDays !== null;
  const cycleDays = manual ? source.manualCycleDays! : estimateCycleDays(source.purchasedAt);
  if (cycleDays === null || cycleDays <= 0) return null;

  if (source.snoozedUntil !== null && now.getTime() < Date.parse(source.snoozedUntil)) return null;

  const elapsed = Math.max(0, toJstDayNumber(now) - days[days.length - 1]!);
  if (elapsed < cycleDays * PREDICTION_THRESHOLD - EPSILON) return null;

  return {
    productId: source.productId,
    name: source.name,
    category: source.category,
    daysSinceLastPurchase: elapsed,
    cycleDays,
    cycleMode: manual ? "manual" : "auto",
    ratio: elapsed / cycleDays,
  };
}

/** 経過率の高い順（同率は商品名順）に並べた予測一覧 */
export function computePredictions(
  sources: readonly PredictionSource[],
  now: Date,
): PredictionDto[] {
  return sources
    .map((source) => computePrediction(source, now))
    .filter((p): p is PredictionDto => p !== null)
    .sort((a, b) => b.ratio - a.ratio || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
