import { CATEGORY_LABELS } from "@contracts/shopping-public";
import type { PredictionDto } from "@contracts/shopping-public";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BellOff, CalendarClock, Plus, Sparkles } from "lucide-react";

import { CATEGORY_ICONS } from "~/public/components/features/shopping/category";
import {
  EmptyState,
  Screen,
  ScreenHeader,
  cardStyle,
  primaryButton,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { useAddProductToList, useSnoozePrediction } from "~/public/hooks/use-shopping-mutations";
import { formatCycleDays } from "~/public/lib/format";
import { predictionsQueryOptions } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/predictions")({
  head: () => ({ meta: [{ title: "購入予測 | kauka" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(predictionsQueryOptions),
  component: PredictionsPage,
});

function PredictionsPage() {
  const { data: predictions = [] } = useQuery(predictionsQueryOptions);
  const addToList = useAddProductToList();
  const snooze = useSnoozePrediction();

  return (
    <Screen>
      <ScreenHeader title="購入予測" />
      {predictions.length === 0 ? (
        <EmptyState icon={Sparkles} tone="accent" title="そろそろ必要な商品はありません">
          購入履歴がたまると、なくなりそうな商品をここでお知らせします。
        </EmptyState>
      ) : (
        <>
          <p
            className={css({
              display: "flex",
              alignItems: "center",
              gap: "2",
              px: "1",
              mb: "3",
              fontSize: "sm",
              color: "text.secondary",
            })}
          >
            <Sparkles
              size={16}
              aria-hidden="true"
              className={css({ color: "text.accent", flexShrink: 0 })}
            />
            購入のペースから、そろそろなくなりそうな商品です
          </p>
          <ul
            className={css({
              listStyle: "none",
              m: "0",
              p: "0",
              display: "flex",
              flexDirection: "column",
              gap: "3",
            })}
          >
            {predictions.map((p) => (
              <PredictionCard
                key={p.productId}
                prediction={p}
                onSnooze={() => snooze.mutate(p.productId)}
                onAdd={() => addToList.mutate(p.productId)}
              />
            ))}
          </ul>
        </>
      )}
    </Screen>
  );
}

function PredictionCard({
  prediction: p,
  onSnooze,
  onAdd,
}: {
  prediction: PredictionDto;
  onSnooze: () => void;
  onAdd: () => void;
}) {
  const Icon = CATEGORY_ICONS[p.category];
  const overdue = p.ratio >= 1.2;
  return (
    <li
      className={cx(
        cardStyle,
        css({ p: "4", animation: "riseIn token(durations.slow) token(easings.standard)" }),
      )}
    >
      <div className={css({ display: "flex", alignItems: "flex-start", gap: "3" })}>
        <span
          className={css({
            flexShrink: 0,
            w: "40px",
            h: "40px",
            borderRadius: "md",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            bg: "bg.accent.subtle",
            color: "text.accent",
          })}
        >
          <Icon size={20} aria-hidden="true" />
        </span>
        <div className={css({ flex: "1", minW: "0" })}>
          <h2
            className={css({
              fontSize: "lg",
              fontWeight: "bold",
              lineHeight: "1.4",
              wordBreak: "break-all",
            })}
          >
            {p.name}
          </h2>
          <p className={css({ fontSize: "xs", color: "text.tertiary" })}>
            {CATEGORY_LABELS[p.category]}
          </p>
        </div>
        {overdue && (
          <span
            className={css({
              flexShrink: 0,
              px: "2",
              py: "0.5",
              borderRadius: "full",
              bg: "warning.subtle",
              color: "warning.text",
              fontSize: "xs",
              fontWeight: "bold",
            })}
          >
            切れているかも
          </span>
        )}
      </div>

      <div className={css({ mt: "3.5" })}>
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            gap: "1.5",
            fontSize: "sm",
            color: "text.secondary",
          })}
        >
          <CalendarClock size={15} aria-hidden="true" className={css({ flexShrink: 0 })} />
          <span>
            前回から
            <strong
              className={css({
                mx: "1",
                color: "text.primary",
                fontVariantNumeric: "tabular-nums",
              })}
            >
              {p.daysSinceLastPurchase}日
            </strong>
            / 周期 {formatCycleDays(p.cycleDays)}
            {p.cycleMode === "manual" && "（手動）"}
          </span>
        </div>
        <div
          aria-hidden="true"
          className={css({
            mt: "2",
            h: "6px",
            borderRadius: "full",
            overflow: "hidden",
            bg: "bg.muted",
          })}
        >
          <div
            style={{ width: `${Math.min(100, Math.round(p.ratio * 100))}%` }}
            className={css({
              h: "100%",
              borderRadius: "full",
              bg: overdue ? "warning" : "bg.accent",
            })}
          />
        </div>
      </div>

      <div className={css({ display: "flex", gap: "2", mt: "4" })}>
        <button
          type="button"
          className={cx(secondaryButton, css({ flex: "1", px: "3", fontSize: "sm" }))}
          onClick={onSnooze}
        >
          <BellOff size={17} aria-hidden="true" />
          まだ必要ない
        </button>
        <button
          type="button"
          className={cx(primaryButton, css({ flex: "1", px: "3", fontSize: "sm" }))}
          onClick={onAdd}
        >
          <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
          リストに追加
        </button>
      </div>
    </li>
  );
}
