import { uiText as appUiText } from "@/i18n/ui-text";
import { getUiLocale } from "@/i18n/locale";
export function isToday(date: Date, ref: Date): boolean {
  return (
    date.getFullYear() === ref.getFullYear() &&
    date.getMonth() === ref.getMonth() &&
    date.getDate() === ref.getDate()
  );
}

export function relativeTime(iso: string): string {
  const then = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - then.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return appUiText("Just now");
  if (diffMin < 60) return appUiText("{{value0}}m ago", {value0: (diffMin)});
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24 && isToday(then, now)) return appUiText("{{value0}}h ago", {value0: (diffHr)});
  return then.toLocaleDateString(getUiLocale("en-US"), {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
