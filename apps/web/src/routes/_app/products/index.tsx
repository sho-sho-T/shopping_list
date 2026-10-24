import { CATEGORY_LABELS } from "@contracts/shopping-public";
import { normalizeName } from "@modules/shopping-write-model";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  Package,
  Plus,
  Search,
  SearchX,
} from "lucide-react";
import { useState } from "react";

import { CATEGORY_ICONS } from "~/public/components/features/shopping/category";
import { EmptyState, Screen, ScreenHeader, cardStyle } from "~/public/components/ui/primitives";
import { useToast } from "~/public/components/ui/toast";
import { useAddProductToList, useUnhideProduct } from "~/public/hooks/use-shopping-mutations";
import { hiddenProductsQueryOptions, productsQueryOptions } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/products/")({
  head: () => ({ meta: [{ title: "商品管理 | kauka" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  component: ProductsPage,
});

const listStyle = cx(cardStyle, css({ listStyle: "none", m: "0", p: "0", overflow: "hidden" }));
const rowDivider = css({
  borderBottom: "1px solid token(colors.border.subtle)",
  _last: { borderBottom: "none" },
});

function ProductsPage() {
  const toast = useToast();
  const { data: products = [] } = useQuery(productsQueryOptions);
  const [search, setSearch] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const { data: allProducts = [] } = useQuery({
    ...hiddenProductsQueryOptions,
    enabled: showHidden,
  });
  const addToList = useAddProductToList();
  const unhide = useUnhideProduct();

  const key = normalizeName(search);
  const visible = products.filter((p) => !key || normalizeName(p.name).includes(key));
  const hidden = allProducts.filter((p) => p.hidden);

  return (
    <Screen>
      <ScreenHeader title="商品管理" />

      {products.length > 0 && (
        <div className={css({ position: "relative", mb: "4" })}>
          <Search
            size={18}
            aria-hidden="true"
            className={css({
              position: "absolute",
              left: "3.5",
              top: "50%",
              transform: "translateY(-50%)",
              color: "text.tertiary",
              pointerEvents: "none",
            })}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="商品を検索"
            aria-label="商品を検索"
            className={css({
              w: "100%",
              minH: "48px",
              pl: "10",
              pr: "4",
              border: "none",
              borderRadius: "md",
              fontSize: "16px",
              bg: "bg.muted",
              color: "text.primary",
              transitionProperty: "background-color, box-shadow",
              transitionDuration: "fast",
              _placeholder: { color: "text.tertiary" },
              _focus: {
                outline: "none",
                bg: "bg.raised",
                boxShadow: "0 0 0 2px token(colors.border.focus)",
              },
            })}
          />
        </div>
      )}

      {products.length === 0 ? (
        <EmptyState icon={Package} tone="brand" title="いつもの商品はまだありません">
          商品を追加するときに詳細設定から「いつもの商品として保存」をオンにすると、ここに表示されます。
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState icon={SearchX} title="見つかりませんでした">
          「{search}」に一致する商品はありません
        </EmptyState>
      ) : (
        <>
          <p
            className={css({
              px: "1",
              mb: "2",
              fontSize: "xs",
              fontWeight: "bold",
              color: "text.tertiary",
            })}
          >
            {visible.length}件の商品
          </p>
          <ul className={listStyle}>
            {visible.map((product) => {
              const Icon = CATEGORY_ICONS[product.category];
              return (
                <li
                  key={product.id}
                  className={cx(rowDivider, css({ display: "flex", alignItems: "center" }))}
                >
                  <Link
                    to="/products/$productId"
                    params={{ productId: product.id }}
                    className={css({
                      flex: "1",
                      minW: "0",
                      minH: "64px",
                      pl: "4",
                      pr: "2",
                      py: "2.5",
                      display: "flex",
                      alignItems: "center",
                      gap: "3",
                      textDecoration: "none",
                      color: "text.primary",
                      transition: "background-color token(durations.fast)",
                      _hover: { color: "text.primary", bg: "bg.subtle" },
                      _active: { bg: "bg.muted" },
                    })}
                  >
                    <span
                      className={css({
                        flexShrink: 0,
                        w: "36px",
                        h: "36px",
                        borderRadius: "md",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        bg: "bg.muted",
                        color: "text.secondary",
                      })}
                    >
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className={css({ flex: "1", minW: "0" })}>
                      <span
                        className={css({
                          display: "block",
                          fontSize: "md",
                          fontWeight: "bold",
                          wordBreak: "break-all",
                        })}
                      >
                        {product.name}
                      </span>
                      <span
                        className={css({
                          display: "flex",
                          alignItems: "center",
                          gap: "1",
                          fontSize: "xs",
                          color: product.onList ? "text.brand" : "text.tertiary",
                        })}
                      >
                        {product.onList && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                        {product.onList ? "リストにあります" : CATEGORY_LABELS[product.category]}
                      </span>
                    </span>
                    <ChevronRight
                      size={18}
                      aria-hidden="true"
                      className={css({ flexShrink: 0, color: "text.disabled" })}
                    />
                  </Link>
                  <div
                    aria-hidden="true"
                    className={css({ w: "1px", h: "32px", bg: "border.subtle" })}
                  />
                  <button
                    type="button"
                    aria-label={`${product.name}をリストに追加`}
                    disabled={product.onList}
                    onClick={() => addToList.mutate(product.id)}
                    className={css({
                      flexShrink: 0,
                      w: "60px",
                      minH: "64px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      bg: "transparent",
                      border: "none",
                      cursor: "pointer",
                      color: "text.brand",
                      _active: { bg: "bg.muted" },
                      _disabled: { color: "text.disabled", cursor: "not-allowed" },
                    })}
                  >
                    <span
                      className={css({
                        w: "34px",
                        h: "34px",
                        borderRadius: "full",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        bg: product.onList ? "transparent" : "bg.primary.subtle",
                      })}
                    >
                      {product.onList ? (
                        <Check size={18} aria-hidden="true" />
                      ) : (
                        <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className={css({ mt: "8" })}>
        <button
          type="button"
          aria-expanded={showHidden}
          onClick={() => setShowHidden((v) => !v)}
          className={css({
            w: "100%",
            minH: "48px",
            px: "1",
            display: "flex",
            alignItems: "center",
            gap: "2",
            bg: "transparent",
            border: "none",
            color: "text.secondary",
            fontSize: "sm",
            fontWeight: "bold",
            cursor: "pointer",
            _hover: { color: "text.primary" },
          })}
        >
          <Eye size={17} aria-hidden="true" />
          {showHidden ? "非表示の商品を閉じる" : "非表示の商品を見る"}
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={css({
              ml: "auto",
              transition: "transform token(durations.normal) token(easings.standard)",
              transform: showHidden ? "rotate(180deg)" : "none",
            })}
          />
        </button>
        {showHidden && (
          <ul
            className={cx(
              listStyle,
              css({ mt: "1", animation: "riseIn token(durations.normal) ease-out" }),
            )}
          >
            {hidden.length === 0 && (
              <li
                className={css({
                  color: "text.tertiary",
                  fontSize: "sm",
                  textAlign: "center",
                  py: "5",
                })}
              >
                非表示の商品はありません
              </li>
            )}
            {hidden.map((product) => (
              <li
                key={product.id}
                className={cx(
                  rowDivider,
                  css({
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "3",
                    pl: "4",
                    pr: "2",
                    minH: "56px",
                  }),
                )}
              >
                <span className={css({ color: "text.tertiary", wordBreak: "break-all" })}>
                  {product.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    unhide.mutate(product.id);
                    toast({ message: `「${product.name}」を再表示しました` });
                  }}
                  className={css({
                    flexShrink: 0,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "1.5",
                    minH: "40px",
                    px: "3",
                    borderRadius: "full",
                    bg: "bg.primary.subtle",
                    border: "none",
                    color: "text.brand",
                    fontSize: "sm",
                    fontWeight: "bold",
                    cursor: "pointer",
                    _active: { transform: "scale(0.96)" },
                  })}
                >
                  <Eye size={15} aria-hidden="true" />
                  再表示
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Screen>
  );
}
