import { DEFAULT_CATEGORY } from "@contracts/shopping-public";
import type { ListItemDto } from "@contracts/shopping-public";
import { normalizeName } from "@modules/shopping-write-model";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CircleCheckBig, LayoutGrid, List, Settings, ShoppingBasket } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AddItemBar } from "~/public/components/features/shopping/add-item-bar";
import type { AddItemValues } from "~/public/components/features/shopping/add-item-bar";
import { ItemSheet } from "~/public/components/features/shopping/item-sheet";
import {
  CheckedSection,
  UncheckedSection,
} from "~/public/components/features/shopping/shopping-list";
import type { ListView } from "~/public/components/features/shopping/shopping-list";
import { EmptyState, Screen, Segmented, iconLinkStyle } from "~/public/components/ui/primitives";
import { useToast } from "~/public/components/ui/toast";
import {
  useAddItem,
  useCheckItem,
  useRemoveItem,
  useUncheckItem,
  useUpdateItem,
} from "~/public/hooks/use-shopping-mutations";
import { shoppingListQueryOptions } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/")({
  head: () => ({ meta: [{ title: "kauka" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(shoppingListQueryOptions),
  component: Home,
});

const viewOptions = [
  { value: "category", label: "カテゴリー別", icon: LayoutGrid },
  { value: "all", label: "すべて", icon: List },
] as const;

/** 端末ごとの表示設定を localStorage に保存する（ルームでは共有しない） */
function useStoredState<T extends string>(
  key: string,
  initial: T,
  isValid: (value: string) => value is T,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved !== null && isValid(saved)) setValue(saved);
    } catch {
      // localStorage が使えない環境では既定値のまま
    }
  }, [key, isValid]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // 保存できなくても動作には影響しない
      }
    },
    [key],
  );
  return [value, update];
}

const isListView = (v: string): v is ListView => v === "category" || v === "all";
const isOpenState = (v: string): v is "open" | "closed" => v === "open" || v === "closed";

const UNDO_MS = 5_000;

/**
 * 削除は「元に戻す」ができるよう、画面からはすぐ消しつつ、サーバーへの削除はトーストが消えるまで待つ。
 * 戻したときにチェック状態や数量がそのまま復元される。
 */
function useDeferredRemove() {
  const removeItem = useRemoveItem();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const removeRef = useRef(removeItem.mutate);
  removeRef.current = removeItem.mutate;

  const forget = useCallback((id: string) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setPending((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);

  const schedule = useCallback(
    (id: string) => {
      setPending((current) => new Set(current).add(id));
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          removeRef.current(id, { onSettled: () => forget(id) });
        }, UNDO_MS),
      );
    },
    [forget],
  );

  // 画面を離れるときは、待っている削除をすぐに確定する
  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const [id, timer] of map) {
        clearTimeout(timer);
        removeRef.current(id);
      }
      map.clear();
    };
  }, []);

  return { pending, schedule, cancel: forget };
}

function Home() {
  const toast = useToast();
  const { data: list } = useQuery(shoppingListQueryOptions);
  const [view, setView] = useStoredState<ListView>("kauka:list-view", "category", isListView);
  const [boughtState, setBoughtState] = useStoredState("kauka:bought-open", "open", isOpenState);
  const [menuItemId, setMenuItemId] = useState<string | null>(null);
  const deferredRemove = useDeferredRemove();

  const addItem = useAddItem();
  const checkItem = useCheckItem();
  const uncheckItem = useUncheckItem();
  const updateItem = useUpdateItem();

  const allItems = useMemo(() => list?.items ?? [], [list]);
  const items = useMemo(
    () => allItems.filter((i) => !deferredRemove.pending.has(i.id)),
    [allItems, deferredRemove.pending],
  );
  const unchecked = useMemo(() => items.filter((i) => i.status === "unchecked"), [items]);
  const checked = useMemo(() => items.filter((i) => i.status === "checked"), [items]);
  const menuItem = items.find((i) => i.id === menuItemId);

  const toggle = (item: ListItemDto) =>
    item.status === "checked" ? uncheckItem.mutate(item.id) : checkItem.mutate(item.id);

  const restore = (item: ListItemDto) => {
    if (item.status === "checked") uncheckItem.mutate(item.id);
    toast({ message: `「${item.name}」を買うものに戻しました` });
  };

  const handleAdd = (values: AddItemValues) => {
    const key = normalizeName(values.name);
    // 削除待ちの項目も含めて探す（サーバー上にはまだ残っているため）
    const existing = allItems.find((i) => normalizeName(i.name) === key);
    if (existing) {
      const wasPending = deferredRemove.pending.has(existing.id);
      if (wasPending) deferredRemove.cancel(existing.id);
      if (existing.status === "unchecked" && !wasPending) {
        toast({ message: `「${existing.name}」はすでに買うものにあります` });
        return;
      }
      // 詳細設定で数量・カテゴリーを指定していれば、戻すときに反映する
      const quantity = values.quantity > 1 ? values.quantity : undefined;
      const category = values.category !== DEFAULT_CATEGORY ? values.category : undefined;
      if (quantity !== undefined || category !== undefined) {
        updateItem.mutate({ itemId: existing.id, quantity, category });
      }
      restore(existing);
      return;
    }
    addItem.mutate({
      name: values.name,
      quantity: values.quantity,
      category: values.category === DEFAULT_CATEGORY ? undefined : values.category,
    });
  };

  const handleRemove = (item: ListItemDto) => {
    setMenuItemId(null);
    deferredRemove.schedule(item.id);
    toast({
      message: `「${item.name}」を削除しました`,
      actionLabel: "元に戻す",
      onAction: () => deferredRemove.cancel(item.id),
    });
  };

  return (
    <Screen withBottomBar>
      <header className={css({ display: "flex", alignItems: "center", gap: "2.5", minH: "56px" })}>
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

      {items.length === 0 ? (
        <EmptyState icon={ShoppingBasket} tone="brand" title="リストはまだ空です">
          下の入力欄から、買うものを追加しましょう。
          <br />
          買ったらチェック。また必要になったらチェックを外すだけです。
        </EmptyState>
      ) : (
        <>
          <div className={css({ mt: "3" })}>
            <Segmented label="表示" value={view} options={viewOptions} onChange={setView} />
          </div>
          {unchecked.length > 0 ? (
            <UncheckedSection
              items={unchecked}
              view={view}
              onToggle={toggle}
              onOpenMenu={(i) => setMenuItemId(i.id)}
            />
          ) : (
            <EmptyState icon={CircleCheckBig} tone="brand" title="買うものはありません">
              必要になったら、買ったもののチェックを外しましょう。
            </EmptyState>
          )}
          {checked.length > 0 && (
            <CheckedSection
              items={checked}
              view={view}
              open={boughtState === "open"}
              onOpenChange={(open) => setBoughtState(open ? "open" : "closed")}
              onToggle={toggle}
              onOpenMenu={(i) => setMenuItemId(i.id)}
            />
          )}
        </>
      )}

      <AddItemBar items={items} onAdd={handleAdd} onRestore={restore} />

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
