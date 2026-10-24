import type { ListItemDto, ProductDto, PurchaseDto } from "@contracts/shopping-public";

import type { PredictionSource } from "./prediction";

export {
  PREDICTION_THRESHOLD,
  computePrediction,
  computePredictions,
  distinctPurchaseDays,
  estimateCycleDays,
  toJstDayNumber,
} from "./prediction";
export type { PredictionSource } from "./prediction";

export interface ShoppingReadModelStore {
  /** 追加日時の昇順 */
  getListItems(roomId: string): Promise<ListItemDto[]>;
  /** 商品名順。onList は同じ商品が買い物リストにあるか */
  listProducts(roomId: string, includeHidden: boolean): Promise<ProductDto[]>;
  /** 購入履歴は新しい順、取り消し済みは含めない */
  getProductDetail(
    roomId: string,
    productId: string,
  ): Promise<{ product: ProductDto; purchases: PurchaseDto[] } | undefined>;
  /** 非表示でなく、買い物リストにない、いつもの商品の購入履歴 */
  getPredictionSources(roomId: string): Promise<PredictionSource[]>;
}
