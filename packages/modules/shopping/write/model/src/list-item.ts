import type { AggregateRoot } from "@contracts/shared-kernel/public";
import type { Category, ItemStatus } from "@contracts/shopping-public";

import { normalizeName } from "./normalize-name";

export interface ListItem extends AggregateRoot<string> {
  readonly roomId: string;
  readonly productId: string | null;
  readonly name: string;
  readonly nameKey: string;
  readonly quantity: number;
  readonly category: Category;
  readonly status: ItemStatus;
  readonly checkedAt: string | null;
  readonly checkedBy: string | null;
  readonly createdBy: string;
}

export interface CreateListItemParams {
  readonly id: string;
  readonly roomId: string;
  readonly productId: string | null;
  readonly name: string;
  readonly quantity: number;
  readonly category: Category;
  readonly createdBy: string;
}

export function createListItem(params: CreateListItemParams): ListItem {
  const name = params.name.trim();
  return {
    id: params.id,
    roomId: params.roomId,
    productId: params.productId,
    name,
    nameKey: normalizeName(name),
    quantity: params.quantity,
    category: params.category,
    status: "unchecked",
    checkedAt: null,
    checkedBy: null,
    createdBy: params.createdBy,
    version: 1,
  };
}

/** チェック済みなら変更なし（冪等） */
export function checkListItem(item: ListItem, userId: string, now: string): ListItem {
  if (item.status === "checked") return item;
  return {
    ...item,
    status: "checked",
    checkedAt: now,
    checkedBy: userId,
    version: item.version + 1,
  };
}

/** 未チェックなら変更なし（冪等） */
export function uncheckListItem(item: ListItem): ListItem {
  if (item.status === "unchecked") return item;
  return {
    ...item,
    status: "unchecked",
    checkedAt: null,
    checkedBy: null,
    version: item.version + 1,
  };
}

export function changeListItem(
  item: ListItem,
  changes: { quantity?: number | undefined; category?: Category | undefined },
): ListItem {
  const quantity = changes.quantity ?? item.quantity;
  const category = changes.category ?? item.category;
  if (quantity === item.quantity && category === item.category) return item;
  return { ...item, quantity, category, version: item.version + 1 };
}

export function renameListItem(item: ListItem, name: string): ListItem {
  const trimmed = name.trim();
  return { ...item, name: trimmed, nameKey: normalizeName(trimmed), version: item.version + 1 };
}

/** 一度きりとして追加済みの項目を、いつもの商品に紐づける */
export function linkListItemToProduct(item: ListItem, productId: string): ListItem {
  return item.productId === productId ? item : { ...item, productId, version: item.version + 1 };
}
