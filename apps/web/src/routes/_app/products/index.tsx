import { CATEGORY_LABELS } from "@contracts/shopping-public";
import { normalizeName } from "@modules/shopping-write-model";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import {
  EmptyState,
  Screen,
  ScreenHeader,
  cardStyle,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { useToast } from "~/public/components/ui/toast";
import { useAddProductToList, useUnhideProduct } from "~/public/hooks/use-shopping-mutations";
import { hiddenProductsQueryOptions, productsQueryOptions } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/products/")({
  head: () => ({ meta: [{ title: "商品管理 | kauka" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  component: ProductsPage,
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
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="商品を検索"
          aria-label="商品を検索"
          className={css({
            w: "100%",
            minH: "48px",
            px: "4",
            mb: "3",
            border: "1px solid",
            borderColor: "border.default",
            borderRadius: "md",
            fontSize: "16px",
            bg: "bg.surface",
          })}
        />
      )}

      {products.length === 0 ? (
        <EmptyState title="いつもの商品はまだありません">
          商品を追加するときに「いつもの商品として保存」をオンにすると、ここに表示されます。
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState title="見つかりませんでした" />
      ) : (
        <ul
          className={css({
            listStyle: "none",
            m: "0",
            p: "0",
            display: "flex",
            flexDirection: "column",
            gap: "2",
          })}
        >
          {visible.map((product) => (
            <li
              key={product.id}
              className={cx(cardStyle, css({ display: "flex", alignItems: "center" }))}
            >
              <Link
                to="/products/$productId"
                params={{ productId: product.id }}
                className={css({
                  flex: "1",
                  minW: "0",
                  minH: "60px",
                  px: "4",
                  py: "2",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  textDecoration: "none",
                  color: "text.primary",
                })}
              >
                <span
                  className={css({ fontSize: "lg", fontWeight: "medium", wordBreak: "break-all" })}
                >
                  {product.name}
                </span>
                <span className={css({ fontSize: "xs", color: "text.tertiary" })}>
                  {CATEGORY_LABELS[product.category]}
                  {product.onList && " ・ リストにあります"}
                </span>
              </Link>
              <button
                type="button"
                aria-label={`${product.name}をリストに追加`}
                disabled={product.onList}
                onClick={() => addToList.mutate(product.id)}
                className={css({
                  flexShrink: 0,
                  w: "52px",
                  minH: "60px",
                  bg: "transparent",
                  border: "none",
                  color: "text.link",
                  fontSize: "2xl",
                  cursor: "pointer",
                  _disabled: { color: "text.disabled", cursor: "not-allowed" },
                })}
              >
                ＋
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className={css({ mt: "8" })}>
        <button
          type="button"
          aria-expanded={showHidden}
          onClick={() => setShowHidden((v) => !v)}
          className={cx(secondaryButton, css({ w: "100%" }))}
        >
          {showHidden ? "▾ 非表示の商品を閉じる" : "▸ 非表示の商品を見る"}
        </button>
        {showHidden && (
          <ul
            className={css({
              listStyle: "none",
              m: "0",
              mt: "3",
              p: "0",
              display: "flex",
              flexDirection: "column",
              gap: "2",
            })}
          >
            {hidden.length === 0 && (
              <li
                className={css({
                  color: "text.tertiary",
                  fontSize: "sm",
                  textAlign: "center",
                  py: "3",
                })}
              >
                非表示の商品はありません
              </li>
            )}
            {hidden.map((product) => (
              <li
                key={product.id}
                className={cx(
                  cardStyle,
                  css({
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "3",
                    px: "4",
                    minH: "56px",
                  }),
                )}
              >
                <span className={css({ color: "text.secondary", wordBreak: "break-all" })}>
                  {product.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    unhide.mutate(product.id);
                    toast({ message: `「${product.name}」を再表示しました` });
                  }}
                  className={css({
                    minH: "44px",
                    px: "3",
                    bg: "transparent",
                    border: "none",
                    color: "text.link",
                    fontWeight: "bold",
                    cursor: "pointer",
                  })}
                >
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
