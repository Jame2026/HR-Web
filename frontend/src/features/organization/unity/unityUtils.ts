import { uiText as appUiText } from "@/i18n/ui-text";
export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 60) return appUiText("{{value0}}m ago", {value0: (mins)});
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return appUiText("{{value0}}h ago", {value0: (hrs)});
  return appUiText("{{value0}}d ago", {value0: (Math.round(hrs / 24))});
}

export function initials(first?: string, last?: string): string {
  return `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase();
}
