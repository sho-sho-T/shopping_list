/** 日本時間の「2026年10月1日」形式 */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(iso));
}

/** 周期（日）を「約7.5日」のように小数1桁までで表す */
export function formatCycleDays(days: number): string {
  const rounded = Math.round(days * 10) / 10;
  return `約${rounded}日`;
}
