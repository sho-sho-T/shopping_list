import { CATEGORIES, CATEGORY_LABELS } from "@contracts/shopping-public";
import type { Category, ListItemDto } from "@contracts/shopping-public";

import {
  FieldLabel,
  Segmented,
  Sheet,
  Stepper,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { css, cx } from "~/styled-system/css";

const categoryOptions = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));

export function ItemSheet({
  item,
  onClose,
  onChangeQuantity,
  onChangeCategory,
  onRemove,
}: {
  item: ListItemDto;
  onClose: () => void;
  onChangeQuantity: (quantity: number) => void;
  onChangeCategory: (category: Category) => void;
  onRemove: () => void;
}) {
  return (
    <Sheet title={item.name} onClose={onClose}>
      <div>
        <FieldLabel>数量</FieldLabel>
        <Stepper label="数量" value={item.quantity} onChange={onChangeQuantity} />
      </div>
      <div>
        <FieldLabel>カテゴリー</FieldLabel>
        <Segmented
          label="カテゴリー"
          value={item.category}
          options={categoryOptions}
          onChange={onChangeCategory}
        />
      </div>
      {item.status === "unchecked" && (
        <button
          type="button"
          onClick={onRemove}
          className={cx(secondaryButton, css({ color: "error.text", borderColor: "error" }))}
        >
          リストから削除
        </button>
      )}
    </Sheet>
  );
}
