import { DEFAULT_CATEGORY } from "@contracts/shopping-public";
import type { Category, ListItemDto, ProductDto } from "@contracts/shopping-public";
import { normalizeName } from "@modules/shopping-write-model";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  LayoutGrid,
  List,
  Package,
  PartyPopper,
  Settings,
  ShoppingBasket,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { AddItemBar } from "~/public/components/features/shopping/add-item-bar";
import type { AddItemValues } from "~/public/components/features/shopping/add-item-bar";
import { ItemSheet } from "~/public/components/features/shopping/item-sheet";
import {
  CheckedSection,
  UncheckedSection,
} from "~/public/components/features/shopping/shopping-list";
import type { ListView } from "~/public/components/features/shopping/shopping-list";
import {
  Badge,
  EmptyState,
  Screen,
  Segmented,
  iconLinkStyle,
  tonalButton,
} from "~/public/components/ui/primitives";
import { useToast } from "~/public/components/ui/toast";
import {
  useAddItem,
  useAddProductToList,
  useCheckItem,
  useClearCheckedItems,
  useRemoveItem,
  useUncheckItem,
  useUpdateItem,
} from "~/public/hooks/use-shopping-mutations";
import {
  predictionsQueryOptions,
  productsQueryOptions,
  shoppingListQueryOptions,
} from "~/public/lib/queries";
import { css, cva, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/")({
  head: () => ({ meta: [{ title: "kauka" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(shoppingListQueryOptions),
      context.queryClient.ensureQueryData(productsQueryOptions),
      context.queryClient.ensureQueryData(predictionsQueryOptions),
    ]),
  component: Home,
});

const VIEW_STORAGE_KEY = "kauka:list-view";
const viewOptions = [
  { value: "category", label: "カテゴリー別", icon: LayoutGrid },
  { value: "all", label: "すべて", icon: List },
] as const;

/** 表示切替は端末ごとの設定として保存する（ルームでは共有しない） */
function useListView(): [ListView, (view: ListView) => void] {
  const [view, setView] = useState<ListView>("category");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_STORAGE_KEY);
      if (saved === "category" || saved === "all") setView(saved);
    } catch {
      // localStorage が使えない環境では既定値のまま
    }
  }, []);

  const update = (next: ListView) => {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // 保存できなくても動作には影響しない
    }
  };
  return [view, update];
}

function Home() {
  const toast = useToast();
  const { data: list } = useQuery(shoppingListQueryOptions);
  const { data: products = [] } = useQuery(productsQueryOptions);
  const { data: predictions = [] } = useQuery(predictionsQueryOptions);
  const [view, setView] = useListView();
  const [menuItemId, setMenuItemId] = useState<string | null>(null);

  const addItem = useAddItem();
  const addProductToList = useAddProductToList();
  const checkItem = useCheckItem();
  const uncheckItem = useUncheckItem();
  const removeItem = useRemoveItem();
  const clearChecked = useClearCheckedItems();
  const updateItem = useUpdateItem();

  const items = useMemo(() => list?.items ?? [], [list]);
  const unchecked = useMemo(() => items.filter((i) => i.status === "unchecked"), [items]);
  const checked = useMemo(
    () =>
      items
        .filter((i) => i.status === "checked")
        .sort((a, b) => (a.checkedAt ?? "").localeCompare(b.checkedAt ?? "")),
    [items],
  );
  const menuItem = items.find((i) => i.id === menuItemId);

  const toggle = (item: ListItemDto) =>
    item.status === "checked" ? uncheckItem.mutate(item.id) : checkItem.mutate(item.id);

  const handleAdd = (values: AddItemValues) => {
    const key = normalizeName(values.name);
    if (items.some((i) => normalizeName(i.name) === key)) {
      toast({ message: `「${values.name}」はすでにリストにあります` });
      return;
    }
    addItem.mutate({
      name: values.name,
      quantity: values.quantity,
      // 未指定なら、いつもの商品に保存済みのカテゴリーを引き継ぐ
      category: values.category === DEFAULT_CATEGORY ? undefined : values.category,
      saveAsProduct: values.saveAsProduct,
    });
  };

  const handleAddProduct = (product: ProductDto) => {
    if (product.onList) {
      toast({ message: `「${product.name}」はすでにリストにあります` });
      return;
    }
    addProductToList.mutate(product.id);
  };

  const handleRemove = (item: ListItemDto) => {
    setMenuItemId(null);
    removeItem.mutate(item.id);
    toast({
      message: `「${item.name}」を削除しました`,
      actionLabel: "元に戻す",
      onAction: () =>
        addItem.mutate({
          name: item.name,
          quantity: item.quantity,
          category: item.category as Category,
        }),
    });
  };

  const total = items.length;
  const progress = total === 0 ? 0 : checked.length / total;

  return (
    <Screen withBottomBar>
      <header
        className={css({
          display: "flex",
          alignItems: "center",
          gap: "2.5",
          minH: "56px",
        })}
      >
        <img
          src="/brand/kauka-mark.png"
          alt=""
          width={40}
          height={40}
          className={css({ w: "40px", h: "40px", objectFit: "contain" })}
        />
        <h1
          className={css({
            fontSize: "2xl",
            fontWeight: "bold",
            letterSpacing: "-0.02em",
            color: "text.primary",
          })}
        >
          kauka
        </h1>
        <Link to="/settings" aria-label="設定" className={cx(iconLinkStyle, css({ ml: "auto" }))}>
          <Settings size={22} aria-hidden="true" />
        </Link>
      </header>

      <nav
        aria-label="メニュー"
        className={css({ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2.5", mt: "3" })}
      >
        <Link to="/predictions" className={navCard}>
          <span className={navIcon({ tone: "accent" })}>
            <Sparkles size={20} aria-hidden="true" />
          </span>
          <span className={css({ flex: "1", minW: "0" })}>
            <span className={navTitle}>購入予測</span>
            <span className={navCaption}>そろそろ必要なもの</span>
          </span>
          {predictions.length > 0 && <Badge tone="accent">{predictions.length}</Badge>}
        </Link>
        <Link to="/products" className={navCard}>
          <span className={navIcon({ tone: "brand" })}>
            <Package size={20} aria-hidden="true" />
          </span>
          <span className={css({ flex: "1", minW: "0" })}>
            <span className={navTitle}>商品管理</span>
            <span className={navCaption}>いつもの商品</span>
          </span>
        </Link>
      </nav>

      {total > 0 && <ProgressCard remaining={unchecked.length} total={total} progress={progress} />}

      {items.length === 0 ? (
        <EmptyState icon={ShoppingBasket} tone="brand" title="買い物リストは空です">
          下の入力欄から、買うものを追加しましょう。
          {predictions.length > 0 && (
            <Link
              to="/predictions"
              className={cx(tonalButton, css({ mt: "5", fontSize: "sm", minH: "44px" }))}
            >
              <Sparkles size={16} aria-hidden="true" />
              そろそろ必要な商品（{predictions.length}件）を見る
            </Link>
          )}
        </EmptyState>
      ) : (
        <>
          {unchecked.length > 0 ? (
            <>
              <div className={css({ mt: "5" })}>
                <Segmented label="表示" value={view} options={viewOptions} onChange={setView} />
              </div>
              <UncheckedSection
                items={unchecked}
                view={view}
                onToggle={toggle}
                onOpenMenu={(i) => setMenuItemId(i.id)}
              />
            </>
          ) : (
            <EmptyState icon={PartyPopper} tone="brand" title="すべてカートに入れました">
              おつかれさまでした。レジに向かいましょう。
            </EmptyState>
          )}
          {checked.length > 0 && (
            <CheckedSection
              items={checked}
              onToggle={toggle}
              onOpenMenu={(i) => setMenuItemId(i.id)}
              onClear={() => clearChecked.mutate()}
            />
          )}
        </>
      )}

      <AddItemBar products={products} onAdd={handleAdd} onAddProduct={handleAddProduct} />

      {menuItem && (
        <ItemSheet
          item={menuItem}
          onClose={() => setMenuItemId(null)}
          onChangeQuantity={(quantity) => updateItem.mutate({ itemId: menuItem.id, quantity })}
          onChangeCategory={(category) => updateItem.mutate({ itemId: menuItem.id, category })}
          onRemove={() => handleRemove(menuItem)}
        />
      )}
    </Screen>
  );
}

const navCard = css({
  display: "flex",
  alignItems: "center",
  gap: "2.5",
  minH: "64px",
  px: "3",
  py: "2.5",
  borderRadius: "lg",
  bg: "bg.surface",
  boxShadow: "0 0 0 1px token(colors.border.subtle), 0 1px 2px rgba(16, 24, 20, 0.04)",
  color: "text.primary",
  textDecoration: "none",
  transitionProperty: "transform, box-shadow, background-color",
  transitionDuration: "fast",
  _hover: { color: "text.primary", bg: "bg.subtle" },
  _active: { transform: "scale(0.97)" },
});

const navIcon = cva({
  base: {
    flexShrink: 0,
    w: "36px",
    h: "36px",
    borderRadius: "md",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },
  variants: {
    tone: {
      brand: { bg: "bg.primary.subtle", color: "text.brand" },
      accent: { bg: "bg.accent.subtle", color: "text.accent" },
    },
  },
});

const navTitle = css({ display: "block", fontSize: "sm", fontWeight: "bold", lineHeight: "1.35" });
const navCaption = css({
  display: "block",
  fontSize: "11px",
  color: "text.tertiary",
  lineHeight: "1.35",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});

/** 買い物の進み具合。店内で「あと何点か」をひと目で把握できるようにする */
function ProgressCard({
  remaining,
  total,
  progress,
}: {
  remaining: number;
  total: number;
  progress: number;
}) {
  const done = remaining === 0;
  return (
    <div
      className={css({
        mt: "4",
        px: "4",
        py: "3.5",
        borderRadius: "lg",
        bg: done ? "bg.primary" : "bg.primary.subtle",
        color: done ? "text.onPrimary" : "text.primary",
        transition: "background-color token(durations.slow)",
      })}
    >
      <div className={css({ display: "flex", alignItems: "baseline", gap: "2" })}>
        {done ? (
          <span className={css({ fontSize: "md", fontWeight: "bold" })}>お買い物完了</span>
        ) : (
          <span className={css({ fontSize: "sm", fontWeight: "bold", color: "text.brand" })}>
            あと
            <span
              className={css({
                mx: "1",
                fontSize: "2xl",
                fontVariantNumeric: "tabular-nums",
                lineHeight: "1",
              })}
            >
              {remaining}
            </span>
            点
          </span>
        )}
        <span
          className={css({
            ml: "auto",
            fontSize: "xs",
            fontWeight: "bold",
            fontVariantNumeric: "tabular-nums",
            color: done ? "text.onPrimary" : "text.tertiary",
            opacity: done ? 0.85 : 1,
          })}
        >
          {total - remaining} / {total} 点カートに入れました
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="買い物の進み具合"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={total - remaining}
        className={css({
          mt: "2.5",
          h: "6px",
          borderRadius: "full",
          overflow: "hidden",
          bg: done ? "rgba(255, 255, 255, 0.3)" : "bg.primary.muted",
        })}
      >
        <div
          style={{ transform: `scaleX(${progress})` }}
          className={css({
            h: "100%",
            borderRadius: "full",
            bg: done ? "neutral.0" : "bg.primary",
            transformOrigin: "left",
            transition: "transform token(durations.slow) token(easings.emphasized)",
          })}
        />
      </div>
    </div>
  );
}
