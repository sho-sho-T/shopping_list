import type { ListItem } from "./list-item";

export interface PurchaseRecord {
  readonly id: string;
  readonly roomId: string;
  readonly listItemId: string;
  readonly productId: string | null;
  readonly productName: string;
  readonly quantity: number;
  readonly purchasedAt: string;
  readonly purchasedBy: string;
}

/** チェック済みになった項目から購入履歴を作る。チェック日時を購入日時の近似値とする */
export function createPurchaseRecord(id: string, checkedItem: ListItem): PurchaseRecord {
  if (checkedItem.status !== "checked" || !checkedItem.checkedAt || !checkedItem.checkedBy) {
    throw new Error("PurchaseRecord can only be created from a checked item");
  }
  return {
    id,
    roomId: checkedItem.roomId,
    listItemId: checkedItem.id,
    productId: checkedItem.productId,
    productName: checkedItem.name,
    quantity: checkedItem.quantity,
    purchasedAt: checkedItem.checkedAt,
    purchasedBy: checkedItem.checkedBy,
  };
}
