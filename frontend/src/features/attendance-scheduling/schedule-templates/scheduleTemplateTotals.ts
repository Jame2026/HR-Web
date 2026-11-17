import type { ScheduleTemplate, ScheduleTemplateDayAssignment } from "./types";

const DAY_KEYS: Array<keyof ScheduleTemplateDayAssignment> = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

export const calculateScheduleTemplateTotals = (days: ScheduleTemplateDayAssignment) => {
  const dayOffWeekend = DAY_KEYS.filter(
    (day) => (days[day] || "OFF").toUpperCase() === "OFF"
  ).length;

  return {
    dayOffWeekend,
    workingDays: DAY_KEYS.length - dayOffWeekend,
  };
};

const readSavedTotal = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === "") return undefined;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue >= 0 ? numericValue : undefined;
};

export const resolveScheduleTemplateTotals = (template: ScheduleTemplate) => {
  const calculated = calculateScheduleTemplateTotals(template.days);

  return {
    dayOffWeekend: readSavedTotal(template.day_off_weekend) ?? calculated.dayOffWeekend,
    workingDays: readSavedTotal(template.working_days) ?? calculated.workingDays,
  };
};
