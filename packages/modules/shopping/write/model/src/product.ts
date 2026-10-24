import type { AggregateRoot } from "@contracts/shared-kernel/public";
import type { Category, CycleMode } from "@contracts/shopping-public";

import { normalizeName } from "./normalize-name";

export const SNOOZE_DAYS = 7;

export interface Product extends AggregateRoot<string> {
  readonly roomId: string;
  readonly name: string;
  readonly nameKey: string;
  readonly category: Category;
  readonly cycleMode: CycleMode;
  readonly manualCycleDays: number | null;
  readonly hidden: boolean;
  readonly snoozedUntil: string | null;
}

export function createProduct(params: {
  id: string;
  roomId: string;
  name: string;
  category: Category;
}): Product {
  const name = params.name.trim();
  return {
    id: params.id,
    roomId: params.roomId,
    name,
    nameKey: normalizeName(name),
    category: params.category,
    cycleMode: "auto",
    manualCycleDays: null,
    hidden: false,
    snoozedUntil: null,
    version: 1,
  };
}

function bump(product: Product, changes: Partial<Product>): Product {
  return { ...product, ...changes, version: product.version + 1 };
}

export function renameProduct(product: Product, name: string): Product {
  const trimmed = name.trim();
  return bump(product, { name: trimmed, nameKey: normalizeName(trimmed) });
}

export function changeProductCategory(product: Product, category: Category): Product {
  return product.category === category ? product : bump(product, { category });
}

export function setProductCycle(
  product: Product,
  mode: CycleMode,
  manualCycleDays: number | undefined,
): Product {
  if (mode === "manual") {
    if (manualCycleDays === undefined) {
      throw new Error("manualCycleDays is required when mode is manual");
    }
    return bump(product, { cycleMode: "manual", manualCycleDays });
  }
  return bump(product, { cycleMode: "auto", manualCycleDays: null });
}

export function hideProduct(product: Product): Product {
  return product.hidden ? product : bump(product, { hidden: true });
}

export function unhideProduct(product: Product): Product {
  return product.hidden ? bump(product, { hidden: false }) : product;
}

export function snoozeProduct(product: Product, now: Date): Product {
  const until = new Date(now.getTime() + SNOOZE_DAYS * 24 * 60 * 60 * 1000);
  return bump(product, { snoozedUntil: until.toISOString() });
}
