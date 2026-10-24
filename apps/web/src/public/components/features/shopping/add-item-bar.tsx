import { CATEGORY_LABELS, DEFAULT_CATEGORY } from "@contracts/shopping-public";
import type { Category, ProductDto } from "@contracts/shopping-public";
import { normalizeName } from "@modules/shopping-write-model";
import { BookmarkPlus, Check, Hash, Plus, Shapes, SlidersHorizontal, Star } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { FieldLabel, Stepper } from "~/public/components/ui/primitives";
import { css, cx } from "~/styled-system/css";

import { CATEGORY_ICONS, CategoryPicker } from "./category";

const MAX_SUGGESTIONS = 5;

export interface AddItemValues {
  name: string;
  quantity: number;
  category: Category;
  saveAsProduct: boolean;
}

/** バーの高さを CSS 変数に流し、トーストなどがバーに隠れないようにする */
function useBottomInset(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty("--kauka-bottom-inset", `${element.offsetHeight}px`);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--kauka-bottom-inset");
    };
  }, [ref]);
}

const summaryChip = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "1",
  px: "2.5",
  py: "1",
  borderRadius: "full",
  bg: "bg.primary.subtle",
  color: "text.brand",
  fontSize: "xs",
  fontWeight: "bold",
});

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
  const barRef = useRef<HTMLDivElement>(null);
  useBottomInset(barRef);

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

  const hasCustomDetails = quantity > 1 || category !== DEFAULT_CATEGORY || saveAsProduct;
  const canSubmit = name.trim().length > 0;

  return (
    <div
      ref={barRef}
      className={css({
        position: "fixed",
        left: "0",
        right: "0",
        bottom: "0",
        zIndex: 50,
        pointerEvents: "none",
      })}
    >
      <div
        className={css({
          pointerEvents: "auto",
          maxW: "600px",
          mx: "auto",
          px: "3",
          pt: "3",
          pb: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
          bg: "bg.glass",
          backdropFilter: "saturate(180%) blur(20px)",
          borderTopRadius: "xl",
          boxShadow:
            "0 -1px 0 token(colors.border.subtle), 0 -8px 24px -12px rgba(16, 24, 20, 0.18)",
          sm: {
            boxShadow:
              "0 0 0 1px token(colors.border.subtle), 0 -8px 24px -12px rgba(16, 24, 20, 0.18)",
          },
        })}
      >
        {suggestions.length > 0 && (
          <div className={css({ mb: "2.5", animation: "riseIn token(durations.normal) ease-out" })}>
            <FieldLabel icon={Star}>いつもの商品から追加</FieldLabel>
            <ul
              aria-label="いつもの商品の候補"
              className={css({
                listStyle: "none",
                m: "0",
                p: "0",
                borderRadius: "md",
                overflow: "hidden",
                bg: "bg.raised",
                boxShadow: "0 0 0 1px token(colors.border.subtle)",
              })}
            >
              {suggestions.map((product) => {
                const Icon = CATEGORY_ICONS[product.category];
                return (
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
                        minH: "50px",
                        px: "3.5",
                        display: "flex",
                        alignItems: "center",
                        gap: "3",
                        bg: "transparent",
                        border: "none",
                        textAlign: "left",
                        fontSize: "md",
                        color: "text.primary",
                        cursor: "pointer",
                        _active: { bg: "bg.muted" },
                        _disabled: { color: "text.disabled", cursor: "not-allowed" },
                      })}
                    >
                      <Icon
                        size={18}
                        aria-hidden="true"
                        className={css({ flexShrink: 0, color: "text.tertiary" })}
                      />
                      <span
                        className={css({
                          flex: "1",
                          minW: "0",
                          fontWeight: "bold",
                          wordBreak: "break-all",
                        })}
                      >
                        {product.name}
                      </span>
                      {product.onList ? (
                        <span
                          className={css({
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "1",
                            fontSize: "xs",
                            color: "text.tertiary",
                          })}
                        >
                          <Check size={14} aria-hidden="true" />
                          リストにあります
                        </span>
                      ) : (
                        <span
                          className={css({
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "2",
                            fontSize: "xs",
                            color: "text.tertiary",
                          })}
                        >
                          {CATEGORY_LABELS[product.category]}
                          <span
                            aria-hidden="true"
                            className={css({
                              w: "28px",
                              h: "28px",
                              borderRadius: "full",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              bg: "bg.primary.subtle",
                              color: "text.brand",
                            })}
                          >
                            <Plus size={16} strokeWidth={2.5} />
                          </span>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {showDetails && (
          <div
            className={css({
              display: "flex",
              flexDirection: "column",
              gap: "4",
              mb: "3",
              p: "3.5",
              borderRadius: "lg",
              bg: "bg.raised",
              boxShadow: "0 0 0 1px token(colors.border.subtle)",
              animation: "riseIn token(durations.normal) ease-out",
            })}
          >
            <div
              className={css({
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              })}
            >
              <FieldLabel icon={Hash}>数量</FieldLabel>
              <Stepper label="数量" value={quantity} onChange={setQuantity} />
            </div>
            <div>
              <FieldLabel icon={Shapes}>カテゴリー</FieldLabel>
              <CategoryPicker value={category} onChange={setCategory} />
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={saveAsProduct}
              onClick={() => setSaveAsProduct((v) => !v)}
              className={css({
                display: "flex",
                alignItems: "center",
                gap: "3",
                minH: "48px",
                px: "1",
                bg: "transparent",
                border: "none",
                color: "text.primary",
                fontSize: "md",
                fontWeight: "bold",
                textAlign: "left",
                cursor: "pointer",
              })}
            >
              <BookmarkPlus
                size={20}
                aria-hidden="true"
                className={css({ color: saveAsProduct ? "text.brand" : "text.tertiary" })}
              />
              <span className={css({ flex: "1" })}>
                いつもの商品として保存
                <span
                  className={css({
                    display: "block",
                    fontSize: "xs",
                    fontWeight: "normal",
                    color: "text.tertiary",
                  })}
                >
                  次回から候補に出て、購入周期を予測します
                </span>
              </span>
              <span
                aria-hidden="true"
                className={css({
                  flexShrink: 0,
                  position: "relative",
                  w: "48px",
                  h: "28px",
                  borderRadius: "full",
                  bg: saveAsProduct ? "bg.primary" : "border.default",
                  transition: "background-color token(durations.normal)",
                })}
              >
                <span
                  className={css({
                    position: "absolute",
                    top: "3px",
                    left: "3px",
                    w: "22px",
                    h: "22px",
                    borderRadius: "full",
                    bg: "neutral.0",
                    boxShadow: "2",
                    transform: saveAsProduct ? "translateX(20px)" : "translateX(0)",
                    transition: "transform token(durations.normal) token(easings.emphasized)",
                  })}
                />
              </span>
            </button>
          </div>
        )}

        <form onSubmit={submit} className={css({ display: "flex", gap: "2" })}>
          <button
            type="button"
            aria-label="詳細設定"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((v) => !v)}
            className={css({
              position: "relative",
              flexShrink: 0,
              w: "52px",
              minH: "52px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "md",
              border: "1px solid",
              borderColor: showDetails ? "border.primary" : "border.default",
              bg: showDetails ? "bg.primary.subtle" : "bg.raised",
              color: showDetails ? "text.brand" : "text.secondary",
              cursor: "pointer",
              transitionProperty: "background-color, border-color, color, transform",
              transitionDuration: "fast",
              _active: { transform: "scale(0.95)" },
            })}
          >
            <SlidersHorizontal size={20} aria-hidden="true" />
            {hasCustomDetails && !showDetails && (
              <span
                aria-hidden="true"
                className={css({
                  position: "absolute",
                  top: "8px",
                  right: "8px",
                  w: "8px",
                  h: "8px",
                  borderRadius: "full",
                  bg: "bg.primary",
                  boxShadow: "0 0 0 2px token(colors.bg.raised)",
                })}
              />
            )}
          </button>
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
              fontWeight: "medium",
              bg: "bg.raised",
              color: "text.primary",
              transitionProperty: "border-color, box-shadow",
              transitionDuration: "fast",
              _placeholder: { color: "text.disabled" },
              _focus: {
                outline: "none",
                borderColor: "border.focus",
                boxShadow: "0 0 0 3px token(colors.bg.primary.muted)",
              },
            })}
          />
          <button
            type="submit"
            aria-label="追加"
            disabled={!canSubmit}
            className={css({
              flexShrink: 0,
              w: "52px",
              minH: "52px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "md",
              border: "none",
              bg: "bg.primary",
              color: "text.onPrimary",
              boxShadow: "0 2px 6px -1px rgba(20, 133, 82, 0.45)",
              cursor: "pointer",
              transitionProperty: "background-color, opacity, transform, box-shadow",
              transitionDuration: "fast",
              _hover: { bg: "bg.primary.hover" },
              _active: { transform: "scale(0.94)" },
              _disabled: {
                bg: "bg.muted",
                color: "text.disabled",
                boxShadow: "none",
                cursor: "not-allowed",
                transform: "none",
              },
            })}
          >
            <Plus size={26} strokeWidth={2.75} aria-hidden="true" />
          </button>
        </form>

        {hasCustomDetails && !showDetails && (
          <div className={cx(css({ display: "flex", flexWrap: "wrap", gap: "1.5", mt: "2" }))}>
            {quantity > 1 && <span className={summaryChip}>× {quantity}</span>}
            {category !== DEFAULT_CATEGORY && (
              <span className={summaryChip}>{CATEGORY_LABELS[category]}</span>
            )}
            {saveAsProduct && (
              <span className={summaryChip}>
                <BookmarkPlus size={12} aria-hidden="true" />
                いつもの商品に保存
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
