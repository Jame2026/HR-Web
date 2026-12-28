export const PAGE_SIZES = [10, 25, 50, 100];

export type PageItem = number | "start-gap" | "end-gap";

/** Page buttons to show: first, last and a window around the current page (7 slots at most). */
export function getPageItems(current: number, total: number): PageItem[] {
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (total <= 7) return range(1, total);
  if (current <= 4) return [...range(1, 5), "end-gap", total];
  if (current >= total - 3) return [1, "start-gap", ...range(total - 4, total)];
  return [1, "start-gap", current - 1, current, current + 1, "end-gap", total];
}
