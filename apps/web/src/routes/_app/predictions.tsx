import { CATEGORY_LABELS } from "@contracts/shopping-public";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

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
        <EmptyState title="今のところ、そろそろ必要な商品はありません">
          購入履歴がたまると、なくなりそうな商品をここでお知らせします。
        </EmptyState>
      ) : (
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
            <li key={p.productId} className={cx(cardStyle, css({ p: "4" }))}>
              <div
                className={css({
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: "3",
                })}
              >
                <h2 className={css({ fontSize: "lg", fontWeight: "bold", wordBreak: "break-all" })}>
                  {p.name}
                </h2>
                <span className={css({ fontSize: "xs", color: "text.tertiary", flexShrink: 0 })}>
                  {CATEGORY_LABELS[p.category]}
                </span>
              </div>
              <p className={css({ mt: "1", fontSize: "sm", color: "text.secondary" })}>
                前回から {p.daysSinceLastPurchase}日 / 周期 {formatCycleDays(p.cycleDays)}
                {p.cycleMode === "manual" && "（手動）"}
              </p>
              <div className={css({ display: "flex", gap: "2", mt: "3" })}>
                <button
                  type="button"
                  className={cx(secondaryButton, css({ flex: "1" }))}
                  onClick={() => snooze.mutate(p.productId)}
                >
                  まだ必要ない
                </button>
                <button
                  type="button"
                  className={cx(primaryButton, css({ flex: "1" }))}
                  onClick={() => addToList.mutate(p.productId)}
                >
                  リストに追加
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
