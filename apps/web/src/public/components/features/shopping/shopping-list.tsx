import { CATEGORIES, CATEGORY_LABELS } from "@contracts/shopping-public";
import type { Category, ListItemDto } from "@contracts/shopping-public";
import { Check, Ellipsis, Eraser, ShoppingBasket, ShoppingCart } from "lucide-react";

import { SectionHeading, cardStyle } from "~/public/components/ui/primitives";
import { css, cx } from "~/styled-system/css";

import { CATEGORY_ICONS } from "./category";

export type ListView = "category" | "all";

/** チェックしたことが指でもわかるよう、対応端末では短く振動させる */
function tapFeedback() {
  try {
    navigator.vibrate?.(8);
  } catch {
    // 振動できない端末では何もしない
  }
}

function ItemRow({
  item,
  onToggle,
  onOpenMenu,
}: {
  item: ListItemDto;
  onToggle: (item: ListItemDto) => void;
  onOpenMenu: (item: ListItemDto) => void;
}) {
  const checked = item.status === "checked";
  return (
    <li
      className={css({
        display: "flex",
        alignItems: "stretch",
        borderBottom: "1px solid token(colors.border.subtle)",
        _last: { borderBottom: "none" },
        animation: "riseIn token(durations.normal) token(easings.standard)",
      })}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => {
          tapFeedback();
          onToggle(item);
        }}
        className={cx(
          "group",
          css({
            flex: "1",
            minW: "0",
            minH: "60px",
            display: "flex",
            alignItems: "center",
            gap: "3.5",
            pl: "4",
            pr: "1",
            py: "2.5",
            bg: "transparent",
            border: "none",
            textAlign: "left",
            cursor: "pointer",
            color: checked ? "text.tertiary" : "text.primary",
            transitionProperty: "background-color, color",
            transitionDuration: "fast",
            _active: { bg: "bg.muted" },
          }),
        )}
      >
        <span
          aria-hidden="true"
          className={css({
            flexShrink: 0,
            w: "28px",
            h: "28px",
            borderRadius: "full",
            border: "2px solid",
            borderColor: checked ? "border.primary" : "border.default",
            bg: checked ? "bg.primary" : "transparent",
            color: "text.onPrimary",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            transitionProperty: "background-color, border-color, transform",
            transitionDuration: "normal",
            _groupActive: { transform: "scale(0.88)" },
            _groupHover: { borderColor: "border.primary" },
          })}
        >
          {checked && (
            <Check
              size={17}
              strokeWidth={3.25}
              className={css({ animation: "checkPop token(durations.slow) ease-out" })}
            />
          )}
        </span>
        <span
          className={css({
            flex: "1",
            minW: "0",
            display: "flex",
            alignItems: "center",
            gap: "2",
            flexWrap: "wrap",
          })}
        >
          <span
            className={css({
              fontSize: "17px",
              fontWeight: checked ? "medium" : "bold",
              lineHeight: "1.4",
              wordBreak: "break-all",
              textDecoration: checked ? "line-through" : "none",
              textDecorationColor: "text.disabled",
              textDecorationThickness: "1.5px",
            })}
          >
            {item.name}
          </span>
          {item.quantity > 1 && (
            <span
              className={css({
                px: "2",
                py: "0.5",
                borderRadius: "full",
                bg: checked ? "bg.muted" : "bg.primary.subtle",
                color: checked ? "text.tertiary" : "text.brand",
                fontSize: "xs",
                fontWeight: "bold",
                fontVariantNumeric: "tabular-nums",
                lineHeight: "1.5",
              })}
            >
              × {item.quantity}
            </span>
          )}
        </span>
      </button>
      <button
        type="button"
        aria-label={`${item.name}のメニュー`}
        onClick={() => onOpenMenu(item)}
        className={css({
          flexShrink: 0,
          w: "52px",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          bg: "transparent",
          border: "none",
          color: "text.disabled",
          cursor: "pointer",
          transitionProperty: "color, background-color",
          transitionDuration: "fast",
          _hover: { color: "text.secondary" },
          _active: { bg: "bg.muted" },
        })}
      >
        <Ellipsis size={20} aria-hidden="true" />
      </button>
    </li>
  );
}

const listStyle = cx(cardStyle, css({ listStyle: "none", m: "0", p: "0", overflow: "hidden" }));

function ItemList({
  items,
  onToggle,
  onOpenMenu,
}: {
  items: ListItemDto[];
  onToggle: (item: ListItemDto) => void;
  onOpenMenu: (item: ListItemDto) => void;
}) {
  return (
    <ul className={listStyle}>
      {items.map((item) => (
        <ItemRow key={item.id} item={item} onToggle={onToggle} onOpenMenu={onOpenMenu} />
      ))}
    </ul>
  );
}

function CategoryHeading({ category, count }: { category: Category; count: number }) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <h3
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "1.5",
        px: "1",
        mb: "1.5",
        fontSize: "xs",
        fontWeight: "bold",
        letterSpacing: "0.04em",
        color: "text.tertiary",
      })}
    >
      <Icon size={14} aria-hidden="true" />
      {CATEGORY_LABELS[category]}
      <span className={css({ fontVariantNumeric: "tabular-nums" })}>{count}</span>
    </h3>
  );
}

export function UncheckedSection({
  items,
  view,
  onToggle,
  onOpenMenu,
}: {
  items: ListItemDto[];
  view: ListView;
  onToggle: (item: ListItemDto) => void;
  onOpenMenu: (item: ListItemDto) => void;
}) {
  return (
    <section aria-label="買うもの" className={css({ mt: "5" })}>
      <SectionHeading icon={ShoppingBasket} title="買うもの" count={items.length} />
      {view === "all" ? (
        <ItemList items={items} onToggle={onToggle} onOpenMenu={onOpenMenu} />
      ) : (
        <div className={css({ display: "flex", flexDirection: "column", gap: "4" })}>
          {CATEGORIES.map((category: Category) => {
            const inCategory = items.filter((item) => item.category === category);
            if (inCategory.length === 0) return null;
            return (
              <div key={category}>
                <CategoryHeading category={category} count={inCategory.length} />
                <ItemList items={inCategory} onToggle={onToggle} onOpenMenu={onOpenMenu} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function CheckedSection({
  items,
  onToggle,
  onOpenMenu,
  onClear,
}: {
  items: ListItemDto[];
  onToggle: (item: ListItemDto) => void;
  onOpenMenu: (item: ListItemDto) => void;
  onClear: () => void;
}) {
  return (
    <section aria-label="カートに入れたもの" className={css({ mt: "8" })}>
      <SectionHeading icon={ShoppingCart} title="カートに入れたもの" count={items.length} muted />
      <div className={css({ opacity: 0.92 })}>
        <ItemList items={items} onToggle={onToggle} onOpenMenu={onOpenMenu} />
      </div>
      <button
        type="button"
        onClick={onClear}
        className={css({
          mt: "3",
          w: "100%",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "2",
          minH: "48px",
          borderRadius: "md",
          border: "1px dashed",
          borderColor: "border.default",
          bg: "transparent",
          color: "text.secondary",
          fontSize: "sm",
          fontWeight: "bold",
          cursor: "pointer",
          transitionProperty: "background-color, transform",
          transitionDuration: "fast",
          _hover: { bg: "bg.muted" },
          _active: { transform: "scale(0.98)" },
        })}
      >
        <Eraser size={16} aria-hidden="true" />
        チェック済みをクリア
      </button>
    </section>
  );
}
