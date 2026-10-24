import { CATEGORIES, CATEGORY_LABELS } from "@contracts/shopping-public";
import type { Category } from "@contracts/shopping-public";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import {
  EmptyState,
  FieldLabel,
  Screen,
  ScreenHeader,
  Segmented,
  cardStyle,
  primaryButton,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { useToast } from "~/public/components/ui/toast";
import {
  useHideProduct,
  useSetProductCycle,
  useUnhideProduct,
  useUpdateProduct,
} from "~/public/hooks/use-shopping-mutations";
import { formatCycleDays, formatDate } from "~/public/lib/format";
import { productDetailQueryOptions } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/products/$productId")({
  head: () => ({ meta: [{ title: "商品詳細 | kauka" }] }),
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(productDetailQueryOptions(params.productId)),
  component: ProductDetailPage,
});

const categoryOptions = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));
const cycleModeOptions = [
  { value: "auto", label: "自動推定" },
  { value: "manual", label: "手動設定" },
] as const;

const textInput = css({
  w: "100%",
  minH: "48px",
  px: "4",
  border: "1px solid",
  borderColor: "border.default",
  borderRadius: "md",
  fontSize: "16px",
  bg: "bg.surface",
});

function ProductDetailPage() {
  const { productId } = Route.useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: detail } = useQuery(productDetailQueryOptions(productId));
  const updateProduct = useUpdateProduct();
  const setCycle = useSetProductCycle();
  const hide = useHideProduct();
  const unhide = useUnhideProduct();

  const product = detail?.product;
  const [name, setName] = useState(product?.name ?? "");
  const [cycleDays, setCycleDays] = useState(String(product?.manualCycleDays ?? ""));

  // 相手の変更が反映されたら、入力欄も追従する
  useEffect(() => {
    if (product) {
      setName(product.name);
      setCycleDays(String(product.manualCycleDays ?? ""));
    }
  }, [product]);

  if (!detail || !product) {
    return (
      <Screen>
        <ScreenHeader title="商品詳細" backTo="/products" />
        <EmptyState title="商品が見つかりません" />
      </Screen>
    );
  }

  const saveName = () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === product.name) {
      setName(product.name);
      return;
    }
    updateProduct.mutate({ productId, name: trimmed });
  };

  const switchCycleMode = (mode: "auto" | "manual") => {
    if (mode === "auto") {
      setCycle.mutate({ productId, mode: "auto" });
      return;
    }
    const initial = Math.min(365, Math.max(1, Math.round(detail.estimatedCycleDays ?? 7)));
    setCycle.mutate({ productId, mode: "manual", manualCycleDays: initial });
  };

  const saveCycleDays = () => {
    const days = Number.parseInt(cycleDays, 10);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      toast({ message: "周期は 1〜365 日で入力してください" });
      return;
    }
    setCycle.mutate({ productId, mode: "manual", manualCycleDays: days });
  };

  const handleHide = () => {
    hide.mutate(productId);
    toast({
      message: `「${product.name}」を非表示にしました`,
      actionLabel: "元に戻す",
      onAction: () => unhide.mutate(productId),
    });
    void navigate({ to: "/products" });
  };

  return (
    <Screen>
      <ScreenHeader title="商品詳細" backTo="/products" />

      <div className={css({ display: "flex", flexDirection: "column", gap: "5" })}>
        <div>
          <FieldLabel>商品名</FieldLabel>
          <input
            type="text"
            value={name}
            maxLength={50}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            aria-label="商品名"
            className={textInput}
          />
        </div>

        <div>
          <FieldLabel>カテゴリー</FieldLabel>
          <Segmented
            label="カテゴリー"
            value={product.category}
            options={categoryOptions}
            onChange={(category: Category) => updateProduct.mutate({ productId, category })}
          />
        </div>

        <div>
          <FieldLabel>購入周期</FieldLabel>
          <Segmented
            label="購入周期の決め方"
            value={product.cycleMode}
            options={cycleModeOptions}
            onChange={switchCycleMode}
          />
          {product.cycleMode === "auto" ? (
            <p className={css({ mt: "2", fontSize: "sm", color: "text.secondary" })}>
              {detail.estimatedCycleDays !== null
                ? `購入履歴から推定: ${formatCycleDays(detail.estimatedCycleDays)}`
                : "購入履歴が2回以上になると周期を推定します"}
            </p>
          ) : (
            <div className={css({ mt: "3", display: "flex", gap: "2", alignItems: "center" })}>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                value={cycleDays}
                onChange={(e) => setCycleDays(e.target.value)}
                aria-label="購入周期（日）"
                className={cx(textInput, css({ flex: "1" }))}
              />
              <span>日ごと</span>
              <button type="button" className={primaryButton} onClick={saveCycleDays}>
                保存
              </button>
            </div>
          )}
        </div>

        <section aria-label="購入履歴">
          <FieldLabel>購入履歴</FieldLabel>
          {detail.purchases.length === 0 ? (
            <p className={css({ fontSize: "sm", color: "text.tertiary" })}>
              まだ購入履歴はありません
            </p>
          ) : (
            <ul className={cx(cardStyle, css({ listStyle: "none", m: "0", p: "0" }))}>
              {detail.purchases.map((purchase) => (
                <li
                  key={purchase.id}
                  className={css({
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "3",
                    px: "4",
                    py: "3",
                    borderBottom: "1px solid token(colors.border.subtle)",
                    _last: { borderBottom: "none" },
                  })}
                >
                  <span>{formatDate(purchase.purchasedAt)}</span>
                  <span className={css({ color: "text.secondary", fontSize: "sm" })}>
                    × {purchase.quantity} ・ {purchase.purchasedByName}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button
          type="button"
          className={cx(secondaryButton, css({ color: "error.text", borderColor: "error" }))}
          onClick={handleHide}
        >
          この商品を非表示にする
        </button>
      </div>
    </Screen>
  );
}
