import { CATEGORIES, CATEGORY_LABELS, DEFAULT_CATEGORY } from "@contracts/shopping-public";
import type { Category, ProductDto } from "@contracts/shopping-public";
import { normalizeName } from "@modules/shopping-write-model";
import { useMemo, useRef, useState } from "react";

import { FieldLabel, Segmented, Stepper } from "~/public/components/ui/primitives";
import { css } from "~/styled-system/css";

const MAX_SUGGESTIONS = 5;
const categoryOptions = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));

export interface AddItemValues {
  name: string;
  quantity: number;
  category: Category;
  saveAsProduct: boolean;
}

/**
 * 画面下部に固定する商品追加バー。基本操作は「商品名を入力 → 追加」だけで、
 * 数量・カテゴリー・いつもの商品への保存は「詳細設定」で必要なときだけ指定する。
 */
export function AddItemBar({
  products,
  onAdd,
  onAddProduct,
}: {
  products: ProductDto[];
  onAdd: (values: AddItemValues) => void;
  onAddProduct: (product: ProductDto) => void;
}) {
  const [name, setName] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [category, setCategory] = useState<Category>(DEFAULT_CATEGORY);
  const [saveAsProduct, setSaveAsProduct] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    const key = normalizeName(name);
    if (!key) return [];
    return products
      .filter((p) => !p.hidden && normalizeName(p.name).includes(key))
      .slice(0, MAX_SUGGESTIONS);
  }, [name, products]);

  const reset = () => {
    setName("");
    setQuantity(1);
    setCategory(DEFAULT_CATEGORY);
    setSaveAsProduct(false);
    inputRef.current?.focus();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onAdd({ name: trimmed, quantity, category, saveAsProduct });
    reset();
  };

  return (
    <div
      className={css({
        position: "fixed",
        left: "0",
        right: "0",
        bottom: "0",
        zIndex: 50,
        bg: "bg.surface",
        borderTop: "1px solid token(colors.border.default)",
        boxShadow: "0 -4px 12px rgba(0, 0, 0, 0.06)",
      })}
    >
      <div
        className={css({
          maxW: "600px",
          mx: "auto",
          px: "4",
          pt: "3",
          pb: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
        })}
      >
        {suggestions.length > 0 && (
          <ul
            aria-label="いつもの商品の候補"
            className={css({
              listStyle: "none",
              m: "0",
              mb: "2",
              p: "0",
              border: "1px solid",
              borderColor: "border.subtle",
              borderRadius: "md",
              overflow: "hidden",
            })}
          >
            {suggestions.map((product) => (
              <li
                key={product.id}
                className={css({
                  borderBottom: "1px solid token(colors.border.subtle)",
                  _last: { borderBottom: "none" },
                })}
              >
                <button
                  type="button"
                  disabled={product.onList}
                  onClick={() => {
                    onAddProduct(product);
                    reset();
                  }}
                  className={css({
                    w: "100%",
                    minH: "48px",
                    px: "3",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "3",
                    bg: "bg.surface",
                    border: "none",
                    textAlign: "left",
                    fontSize: "md",
                    cursor: "pointer",
                    _disabled: { color: "text.disabled", cursor: "not-allowed" },
                  })}
                >
                  <span>{product.name}</span>
                  <span className={css({ fontSize: "xs", color: "text.tertiary" })}>
                    {product.onList ? "リストにあります" : CATEGORY_LABELS[product.category]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {showDetails && (
          <div className={css({ display: "flex", flexDirection: "column", gap: "3", mb: "3" })}>
            <div>
              <FieldLabel>数量</FieldLabel>
              <Stepper label="数量" value={quantity} onChange={setQuantity} />
            </div>
            <div>
              <FieldLabel>カテゴリー</FieldLabel>
              <Segmented
                label="カテゴリー"
                value={category}
                options={categoryOptions}
                onChange={setCategory}
              />
            </div>
            <label
              className={css({
                display: "flex",
                alignItems: "center",
                gap: "3",
                minH: "44px",
                fontSize: "md",
              })}
            >
              <input
                type="checkbox"
                checked={saveAsProduct}
                onChange={(e) => setSaveAsProduct(e.target.checked)}
                className={css({ w: "22px", h: "22px" })}
              />
              いつもの商品として保存
            </label>
          </div>
        )}

        <form onSubmit={submit} className={css({ display: "flex", gap: "2" })}>
          <input
            ref={inputRef}
            type="text"
            value={name}
            maxLength={50}
            onChange={(e) => setName(e.target.value)}
            placeholder="商品名を入力"
            aria-label="商品名"
            enterKeyHint="done"
            autoComplete="off"
            className={css({
              flex: "1",
              minW: "0",
              minH: "52px",
              px: "4",
              border: "1px solid",
              borderColor: "border.default",
              borderRadius: "md",
              // 16px 未満だと iOS Safari でフォーカス時に画面が拡大される
              fontSize: "16px",
              bg: "bg.surface",
            })}
          />
          <button
            type="submit"
            aria-label="追加"
            disabled={name.trim().length === 0}
            className={css({
              flexShrink: 0,
              w: "52px",
              minH: "52px",
              borderRadius: "md",
              border: "none",
              bg: "bg.primary",
              color: "text.inverse",
              fontSize: "2xl",
              fontWeight: "bold",
              cursor: "pointer",
              _disabled: { opacity: 0.4, cursor: "not-allowed" },
            })}
          >
            ＋
          </button>
        </form>
        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails((v) => !v)}
          className={css({
            mt: "1",
            minH: "40px",
            px: "1",
            bg: "transparent",
            border: "none",
            color: "text.link",
            fontSize: "sm",
            fontWeight: "semibold",
            cursor: "pointer",
          })}
        >
          {showDetails ? "▾ 詳細設定を閉じる" : "▸ 詳細設定"}
        </button>
      </div>
    </div>
  );
}
