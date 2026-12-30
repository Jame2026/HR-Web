import { getUiLocale } from "@/i18n/locale";

/** Formats an API date (YYYY-MM-DD) without time zone shifts. */
export const formatDay = (isoDate: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(getUiLocale("en-GB"), { ...options, timeZone: "UTC" });

/** Today's local date as YYYY-MM-DD. */
export const todayIso = () => new Date().toLocaleDateString("en-CA");
