import { getUiLocale } from "@/i18n/locale";
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const toYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export const hoursBetween = (start: string | null, end: string | null): number => {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const mins = eh * 60 + em - (sh * 60 + sm);
  return mins > 0 ? mins / 60 : 0;
};

export const fmtDateLabel = (ymd: string): string =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString(getUiLocale("en-US"), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

export const emptyForm = {
  log_date: toYMD(new Date()),
  start_time: "08:00",
  end_time: "12:00",
  activity: "",
  notes: "",
};
