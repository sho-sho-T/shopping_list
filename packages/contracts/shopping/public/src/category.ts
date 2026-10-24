import { z } from "zod";

export const CATEGORIES = ["food", "daily", "other", "uncategorized"] as const;

export const CategorySchema = z.enum(CATEGORIES);

export type Category = z.infer<typeof CategorySchema>;

export const CATEGORY_LABELS: Record<Category, string> = {
  food: "食品",
  daily: "日用品",
  other: "その他",
  uncategorized: "未分類",
};

export const DEFAULT_CATEGORY: Category = "uncategorized";
