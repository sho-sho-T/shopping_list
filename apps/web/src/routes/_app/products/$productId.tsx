import type { Category } from "@contracts/shopping-public";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  CalendarClock,
  Check,
  EyeOff,
  History,
  PackageX,
  Pencil,
  Repeat,
  Shapes,
  UserRound,
  Wand2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { CATEGORY_ICONS, CategoryPicker } from "~/public/components/features/shopping/category";
import {
  EmptyState,
  FieldLabel,
  Screen,
  ScreenHeader,
  Segmented,
  cardStyle,
  dangerButton,
  primaryButton,
  textInputStyle,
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

const cycleModeOptions = [
  { value: "auto", label: "自動推定", icon: Wand2 },
  { value: "manual", label: "手動設定", icon: Pencil },
] as const;

const sectionCard = cx(cardStyle, css({ p: "4" }));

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
        <ScreenHeader title="商品詳細" backTo="/products" backLabel="商品管理" />
        <EmptyState icon={PackageX} title="商品が見つかりません" />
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

  const Icon = CATEGORY_ICONS[product.category];

  return (
    <Screen>
      <ScreenHeader title="商品詳細" backTo="/products" backLabel="商品管理" />

      <div className={css({ display: "flex", flexDirection: "column", gap: "4" })}>
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            gap: "3",
            px: "1",
            py: "2",
          })}
        >
          <span
            className={css({
              flexShrink: 0,
              w: "52px",
              h: "52px",
              borderRadius: "lg",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              bg: "bg.primary.subtle",
              color: "text.brand",
            })}
          >
            <Icon size={26} aria-hidden="true" />
          </span>
          <div className={css({ minW: "0" })}>
            <p
              className={css({
                fontSize: "xl",
                fontWeight: "bold",
                lineHeight: "1.35",
                wordBreak: "break-all",
              })}
            >
              {product.name}
            </p>
            <p
              className={css({
                display: "flex",
                alignItems: "center",
                gap: "1",
                fontSize: "xs",
                color: product.onList ? "text.brand" : "text.tertiary",
              })}
            >
              {product.onList && <Check size={12} strokeWidth={3} aria-hidden="true" />}
              {product.onList ? "買い物リストにあります" : `購入 ${detail.purchases.length}回`}
            </p>
          </div>
        </div>

        <section className={sectionCard}>
          <FieldLabel icon={Pencil}>商品名</FieldLabel>
          <input
            type="text"
            value={name}
            maxLength={50}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            aria-label="商品名"
            enterKeyHint="done"
            className={textInputStyle}
          />
          <div className={css({ mt: "5" })}>
            <FieldLabel icon={Shapes}>カテゴリー</FieldLabel>
            <CategoryPicker
              value={product.category}
              onChange={(category: Category) => updateProduct.mutate({ productId, category })}
            />
          </div>
        </section>

        <section className={sectionCard}>
          <FieldLabel icon={Repeat}>購入周期</FieldLabel>
          <Segmented
            label="購入周期の決め方"
            value={product.cycleMode}
            options={cycleModeOptions}
            onChange={switchCycleMode}
          />
          {product.cycleMode === "auto" ? (
            <div
              className={css({
                mt: "3",
                display: "flex",
                alignItems: "center",
                gap: "2.5",
                p: "3",
                borderRadius: "md",
                bg: "bg.subtle",
                fontSize: "sm",
                color: "text.secondary",
              })}
            >
              <CalendarClock
                size={18}
                aria-hidden="true"
                className={css({ flexShrink: 0, color: "text.brand" })}
              />
              {detail.estimatedCycleDays !== null ? (
                <span>
                  購入履歴から推定:
                  <strong className={css({ ml: "1", color: "text.primary" })}>
                    {formatCycleDays(detail.estimatedCycleDays)}
                  </strong>
                  ごと
                </span>
              ) : (
                "購入履歴が2回以上になると周期を推定します"
              )}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveCycleDays();
              }}
              className={css({ mt: "3", display: "flex", gap: "2", alignItems: "center" })}
            >
              <div className={css({ position: "relative", flex: "1" })}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={365}
                  value={cycleDays}
                  onChange={(e) => setCycleDays(e.target.value)}
                  aria-label="購入周期（日）"
                  className={cx(
                    textInputStyle,
                    css({ pr: "16", fontVariantNumeric: "tabular-nums" }),
                  )}
                />
                <span
                  className={css({
                    position: "absolute",
                    right: "4",
                    top: "50%",
                    transform: "translateY(-50%)",
                    fontSize: "sm",
                    color: "text.tertiary",
                    pointerEvents: "none",
                  })}
                >
                  日ごと
                </span>
              </div>
              <button type="submit" className={primaryButton}>
                保存
              </button>
            </form>
          )}
        </section>

        <section aria-label="購入履歴">
          <FieldLabel icon={History}>購入履歴</FieldLabel>
          {detail.purchases.length === 0 ? (
            <div
              className={cx(
                cardStyle,
                css({ py: "6", textAlign: "center", fontSize: "sm", color: "text.tertiary" }),
              )}
            >
              まだ購入履歴はありません
            </div>
          ) : (
            <ol className={cx(cardStyle, css({ listStyle: "none", m: "0", p: "0" }))}>
              {detail.purchases.map((purchase) => (
                <li
                  key={purchase.id}
                  className={css({
                    display: "flex",
                    alignItems: "center",
                    gap: "3",
                    px: "4",
                    py: "3",
                    borderBottom: "1px solid token(colors.border.subtle)",
                    _last: { borderBottom: "none" },
                  })}
                >
                  <span
                    aria-hidden="true"
                    className={css({
                      flexShrink: 0,
                      w: "8px",
                      h: "8px",
                      borderRadius: "full",
                      bg: "bg.primary",
                    })}
                  />
                  <span className={css({ flex: "1", fontWeight: "medium" })}>
                    {formatDate(purchase.purchasedAt)}
                  </span>
                  <span
                    className={css({
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "1.5",
                      color: "text.tertiary",
                      fontSize: "sm",
                    })}
                  >
                    × {purchase.quantity}
                    <UserRound size={14} aria-hidden="true" />
                    {purchase.purchasedByName}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <button type="button" className={cx(dangerButton, css({ mt: "2" }))} onClick={handleHide}>
          <EyeOff size={18} aria-hidden="true" />
          この商品を非表示にする
        </button>
      </div>
    </Screen>
  );
}
