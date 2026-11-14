import { uiText as appUiText } from "@/i18n/ui-text";
import { getUiLocale } from "@/i18n/locale";
export const initials = (name: string): string =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

export const normalizeStage = (stage: string): string =>
  stage === "applied" ? "cv_received" : stage === "interview" ? "hr_interview" : stage;

export const formatRelative = (ts: string): string => {
  if (!ts) return "";
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60000) return appUiText("just now");
  if (diff < 3600000) return appUiText("{{value0}}m ago", {value0: (Math.floor(diff / 60000))});
  if (diff < 86400000) return appUiText("{{value0}}h ago", {value0: (Math.floor(diff / 3600000))});
  if (diff < 604800000) return appUiText("{{value0}}d ago", {value0: (Math.floor(diff / 86400000))});
  return new Date(ts).toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
};

export const formatDateTime = (ts?: string | null): string => {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString(getUiLocale("en-US"), {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

export const formatScheduleDateTime = (iso: string): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const tom = new Date();
  tom.setDate(tom.getDate() + 1);
  const isTomorrow = d.toDateString() === tom.toDateString();

  const timeStr = d.toLocaleTimeString(getUiLocale("en-US"), { hour: "numeric", minute: "2-digit" });
  if (isToday) return `Today at ${timeStr}`;
  if (isTomorrow) return `Tomorrow at ${timeStr}`;
  return `${d.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric", year: "numeric" })} at ${timeStr}`;
};
