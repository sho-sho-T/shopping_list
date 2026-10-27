import { CATEGORIES, CATEGORY_LABELS } from "@contracts/shopping-public";
import type { Category, ListItemDto } from "@contracts/shopping-public";
import { Check, ChevronDown, Ellipsis, PackageCheck, ShoppingBasket } from "lucide-react";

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

/** 表示切替（カテゴリー別 / すべて）に従って項目を並べる */
function GroupedItems({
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
  if (view === "all") {
    return <ItemList items={items} onToggle={onToggle} onOpenMenu={onOpenMenu} />;
  }
  return (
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
      <GroupedItems items={items} view={view} onToggle={onToggle} onOpenMenu={onOpenMenu} />
    </section>
  );
}

const byName = (a: ListItemDto, b: ListItemDto) => a.name.localeCompare(b.name, "ja");

/**
 * 買ったもの。項目はここに残り続け、チェックを外すと「買うもの」に戻る。
 * 次に必要になったとき探しやすいよう、位置が変わらない名前順にする。
 */
export function CheckedSection({
  items,
  view,
  open,
  onOpenChange,
  onToggle,
  onOpenMenu,
}: {
  items: ListItemDto[];
  view: ListView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggle: (item: ListItemDto) => void;
  onOpenMenu: (item: ListItemDto) => void;
}) {
  const sorted = items.toSorted(byName);
  return (
    <section aria-label="買ったもの" className={css({ mt: "8" })}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className={css({
          w: "100%",
          display: "flex",
          alignItems: "center",
          gap: "2",
          minH: "44px",
          px: "1",
          mb: "1",
          bg: "transparent",
          border: "none",
          color: "text.secondary",
          textAlign: "left",
          cursor: "pointer",
          _hover: { color: "text.primary" },
        })}
      >
        <PackageCheck size={18} aria-hidden="true" className={css({ color: "text.tertiary" })} />
        <span className={css({ fontSize: "md", fontWeight: "bold" })}>
          買ったもの
          <span
            className={css({
              ml: "1.5",
              color: "text.tertiary",
              fontVariantNumeric: "tabular-nums",
            })}
          >
            （{items.length}）
          </span>
        </span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={css({
            ml: "auto",
            color: "text.tertiary",
            transition: "transform token(durations.normal) token(easings.standard)",
            transform: open ? "rotate(180deg)" : "none",
          })}
        />
      </button>
      {open && (
        <div className={css({ animation: "riseIn token(durations.normal) ease-out" })}>
          <p className={css({ px: "1", mb: "3", fontSize: "xs", color: "text.tertiary" })}>
            また必要になったら、チェックを外すと買うものに戻ります
          </p>
          <GroupedItems items={sorted} view={view} onToggle={onToggle} onOpenMenu={onOpenMenu} />
        </div>
      )}
    </section>
  );
}
