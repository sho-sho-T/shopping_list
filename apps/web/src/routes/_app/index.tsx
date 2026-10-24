import { DEFAULT_CATEGORY } from "@contracts/shopping-public";
import type { Category, ListItemDto, ProductDto } from "@contracts/shopping-public";
import { normalizeName } from "@modules/shopping-write-model";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { AddItemBar } from "~/public/components/features/shopping/add-item-bar";
import type { AddItemValues } from "~/public/components/features/shopping/add-item-bar";
import { ItemSheet } from "~/public/components/features/shopping/item-sheet";
import {
  CheckedSection,
  UncheckedSection,
} from "~/public/components/features/shopping/shopping-list";
import type { ListView } from "~/public/components/features/shopping/shopping-list";
import { Badge, EmptyState, Screen, Segmented, chipStyle } from "~/public/components/ui/primitives";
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
import { css } from "~/styled-system/css";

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
  { value: "category", label: "カテゴリー別" },
  { value: "all", label: "すべて" },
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

  return (
    <Screen withBottomBar>
      <header
        className={css({ display: "flex", alignItems: "center", justifyContent: "space-between" })}
      >
        <h1 className={css({ fontSize: "xl", fontWeight: "bold" })}>kauka</h1>
        <Link
          to="/settings"
          aria-label="設定"
          className={css({
            minH: "44px",
            minW: "44px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "xl",
            textDecoration: "none",
          })}
        >
          ⚙
        </Link>
      </header>

      <nav
        aria-label="メニュー"
        className={css({ display: "flex", flexWrap: "wrap", gap: "2", mt: "2" })}
      >
        <Link to="/predictions" className={chipStyle}>
          購入予測
          {predictions.length > 0 && <Badge>{predictions.length}</Badge>}
        </Link>
        <Link to="/products" className={chipStyle}>
          商品管理
        </Link>
      </nav>

      <div className={css({ mt: "4" })}>
        <Segmented label="表示" value={view} options={viewOptions} onChange={setView} />
      </div>

      {items.length === 0 ? (
        <EmptyState title="買い物リストは空です">
          下の入力欄から商品を追加できます。
          {predictions.length > 0 && (
            <>
              <br />
              <Link to="/predictions">そろそろ必要な商品（{predictions.length}件）を見る</Link>
            </>
          )}
        </EmptyState>
      ) : (
        <>
          {unchecked.length > 0 ? (
            <UncheckedSection
              items={unchecked}
              view={view}
              onToggle={toggle}
              onOpenMenu={(i) => setMenuItemId(i.id)}
            />
          ) : (
            <EmptyState title="すべてカートに入れました" />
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
