import type { Category, ListItemDto } from "@contracts/shopping-public";
import { Hash, Shapes, Trash2 } from "lucide-react";

import { FieldLabel, Sheet, Stepper, dangerButton } from "~/public/components/ui/primitives";

import { CategoryPicker } from "./category";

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
    <Sheet
      title={item.name}
      description={item.status === "checked" ? "カートに入れました" : "変更はすぐに反映されます"}
      onClose={onClose}
    >
      <div>
        <FieldLabel icon={Hash}>数量</FieldLabel>
        <Stepper label="数量" value={item.quantity} onChange={onChangeQuantity} />
      </div>
      <div>
        <FieldLabel icon={Shapes}>カテゴリー</FieldLabel>
        <CategoryPicker value={item.category} onChange={onChangeCategory} />
      </div>
      {item.status === "unchecked" && (
        <button type="button" onClick={onRemove} className={dangerButton}>
          <Trash2 size={18} aria-hidden="true" />
          リストから削除
        </button>
      )}
    </Sheet>
  );
}
