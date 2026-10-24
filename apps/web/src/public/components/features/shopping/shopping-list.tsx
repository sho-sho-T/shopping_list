import { CATEGORIES, CATEGORY_LABELS } from "@contracts/shopping-public";
import type { Category, ListItemDto } from "@contracts/shopping-public";

import { css } from "~/styled-system/css";

export type ListView = "category" | "all";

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
      })}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onToggle(item)}
        className={css({
          flex: "1",
          minW: "0",
          minH: "60px",
          display: "flex",
          alignItems: "center",
          gap: "4",
          px: "1",
          py: "2",
          bg: "transparent",
          border: "none",
          textAlign: "left",
          cursor: "pointer",
          color: checked ? "text.disabled" : "text.primary",
        })}
      >
        <span
          aria-hidden="true"
          className={css({
            flexShrink: 0,
            w: "30px",
            h: "30px",
            borderRadius: "sm",
            border: "2px solid",
            borderColor: checked ? "bg.primary" : "border.default",
            bg: checked ? "bg.primary" : "bg.surface",
            color: "text.inverse",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "md",
            fontWeight: "bold",
          })}
        >
          {checked ? "✓" : ""}
        </span>
        <span
          className={css({
            fontSize: "lg",
            fontWeight: "medium",
            lineHeight: "1.4",
            wordBreak: "break-all",
            textDecoration: checked ? "line-through" : "none",
          })}
        >
          {item.name}
          {item.quantity > 1 && (
            <span
              className={css({
                ml: "2",
                fontWeight: "bold",
                color: checked ? "text.disabled" : "text.secondary",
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
          bg: "transparent",
          border: "none",
          color: "text.tertiary",
          fontSize: "xl",
          cursor: "pointer",
        })}
      >
        ⋯
      </button>
    </li>
  );
}

const sectionTitle = css({
  fontSize: "sm",
  fontWeight: "bold",
  color: "text.secondary",
  mt: "5",
  mb: "1",
});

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
  const rows = (list: ListItemDto[]) => (
    <ul className={css({ listStyle: "none", m: "0", p: "0" })}>
      {list.map((item) => (
        <ItemRow key={item.id} item={item} onToggle={onToggle} onOpenMenu={onOpenMenu} />
      ))}
    </ul>
  );

  return (
    <section aria-label="買うもの">
      <h2 className={css({ fontSize: "md", fontWeight: "bold", mt: "4" })}>
        買うもの（{items.length}）
      </h2>
      {view === "all"
        ? rows(items)
        : CATEGORIES.map((category: Category) => {
            const inCategory = items.filter((item) => item.category === category);
            if (inCategory.length === 0) return null;
            return (
              <div key={category}>
                <h3 className={sectionTitle}>{CATEGORY_LABELS[category]}</h3>
                {rows(inCategory)}
              </div>
            );
          })}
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
    <section
      aria-label="カートに入れたもの"
      className={css({ mt: "6", pt: "4", borderTop: "2px solid token(colors.border.subtle)" })}
    >
      <h2 className={css({ fontSize: "md", fontWeight: "bold", color: "text.secondary" })}>
        カートに入れたもの（{items.length}）
      </h2>
      <ul className={css({ listStyle: "none", m: "0", p: "0" })}>
        {items.map((item) => (
          <ItemRow key={item.id} item={item} onToggle={onToggle} onOpenMenu={onOpenMenu} />
        ))}
      </ul>
      <button
        type="button"
        onClick={onClear}
        className={css({
          mt: "4",
          w: "100%",
          minH: "48px",
          borderRadius: "md",
          border: "1px solid",
          borderColor: "border.default",
          bg: "bg.surface",
          fontWeight: "semibold",
          cursor: "pointer",
          _hover: { bg: "bg.muted" },
        })}
      >
        チェック済みをクリア
      </button>
    </section>
  );
}
