import { getUiLocale } from "@/i18n/locale";

/** "15/12/2026, 04:30 pm" in Phnom Penh time — same format as Time Request. */
export const formatDateTime = (value: unknown): string => {
  if (value == null || value === "") return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(getUiLocale("en-GB"), {
    timeZone: "Asia/Phnom_Penh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
};
