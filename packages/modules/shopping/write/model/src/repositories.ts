import type { ListItem } from "./list-item";
import type { Product } from "./product";
import type { PurchaseRecord } from "./purchase-record";

/** すべてのメソッドは roomId を必須とし、他ルームのデータには到達できない */
export interface ProductRepository {
  findById(roomId: string, id: string): Promise<Product | undefined>;
  findByNameKey(roomId: string, nameKey: string): Promise<Product | undefined>;
  /** version === 1 なら insert、それ以外は version - 1 に対する楽観ロック付き update */
  save(product: Product): Promise<void>;
}

export interface ListItemRepository {
  findById(roomId: string, id: string): Promise<ListItem | undefined>;
  findByNameKey(roomId: string, nameKey: string): Promise<ListItem | undefined>;
  /** (roomId, nameKey) が重複する場合は挿入せず false を返す */
  insert(item: ListItem): Promise<boolean>;
  /** 数量・カテゴリー・名前・商品の紐づけの更新（楽観ロック付き） */
  update(item: ListItem): Promise<void>;
  /** 項目を削除する（チェック状態は問わない。購入履歴は残す）。削除できたら true */
  delete(roomId: string, id: string): Promise<boolean>;
  /** チェック済み項目を一括削除する（購入履歴は残す）。削除件数を返す */
  deleteChecked(roomId: string): Promise<number>;
  /**
   * 未チェック → チェック済みへの遷移、購入履歴の作成、対象商品の延期解除を1トランザクションで行う。
   * 既にチェック済みなら何もしない（同時チェックでも購入履歴は1件）
   */
  saveCheck(checked: ListItem, record: PurchaseRecord): Promise<void>;
  /** チェック済み → 未チェックへの遷移と、対応する有効な購入履歴の取り消しを行う */
  saveUncheck(unchecked: ListItem, cancelledAt: string): Promise<void>;
}
