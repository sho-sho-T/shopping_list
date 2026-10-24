import { CATEGORIES, CATEGORY_LABELS } from "@contracts/shopping-public";
import type { Category } from "@contracts/shopping-public";
import { Apple, CircleDashed, Shapes, SprayCan } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { css } from "~/styled-system/css";

/** カテゴリーごとのアイコン。一覧の見出しや選択肢で、文字より先に目に入る手がかりにする */
export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  food: Apple,
  daily: SprayCan,
  other: Shapes,
  uncategorized: CircleDashed,
};

/** カテゴリーをアイコン付きのタイルから選ぶ（4つを1行に並べる） */
export function CategoryPicker({
  value,
  onChange,
  label = "カテゴリー",
}: {
  value: Category;
  onChange: (category: Category) => void;
  label?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={css({ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "2" })}
    >
      {CATEGORIES.map((category) => {
        const selected = category === value;
        const Icon = CATEGORY_ICONS[category];
        return (
          <button
            key={category}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(category)}
            className={css({
              minW: "0",
              minH: "64px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "1",
              borderRadius: "md",
              border: "1.5px solid",
              borderColor: selected ? "border.primary" : "border.default",
              bg: selected ? "bg.primary.subtle" : "bg.raised",
              color: selected ? "text.brand" : "text.secondary",
              fontSize: "xs",
              fontWeight: "bold",
              cursor: "pointer",
              transitionProperty: "background-color, border-color, color, transform",
              transitionDuration: "fast",
              _active: { transform: "scale(0.96)" },
            })}
          >
            <Icon size={20} strokeWidth={selected ? 2.25 : 1.9} aria-hidden="true" />
            {CATEGORY_LABELS[category]}
          </button>
        );
      })}
    </div>
  );
}
