/**
 * 重複判定・候補検索に使う正規化名。
 * NFKC 正規化 → 前後の空白除去と連続空白の圧縮 → 英字の小文字化。
 * ひらがな/カタカナの同一視はしない。
 */
export function normalizeName(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}
