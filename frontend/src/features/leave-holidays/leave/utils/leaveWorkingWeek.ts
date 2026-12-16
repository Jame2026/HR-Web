export type WorkingWeek = number[];

export const DEFAULT_WORKING_WEEK: WorkingWeek = [0, 1, 1, 1, 1, 1, 0];

export const WORKING_WEEK_PRESETS: ReadonlyArray<{ value: string; label: string; week: WorkingWeek }> = [
  { value: "mon_fri", label: "Mon–Fri", week: [0, 1, 1, 1, 1, 1, 0] },
  { value: "mon_sat_half", label: "Mon–Sat (Saturday morning)", week: [0, 1, 1, 1, 1, 1, 0.5] },
  { value: "mon_sat_full", label: "Mon–Sat (full days)", week: [0, 1, 1, 1, 1, 1, 1] },
];

export const CUSTOM_WORKING_WEEK = "custom";

export const WEEK_DISPLAY_ORDER: ReadonlyArray<{ index: number; short: string; long: string }> = [
  { index: 1, short: "Mon", long: "Monday" },
  { index: 2, short: "Tue", long: "Tuesday" },
  { index: 3, short: "Wed", long: "Wednesday" },
  { index: 4, short: "Thu", long: "Thursday" },
  { index: 5, short: "Fri", long: "Friday" },
  { index: 6, short: "Sat", long: "Saturday" },
  { index: 0, short: "Sun", long: "Sunday" },
];

export function resolveWorkingWeek(week?: readonly number[] | null): WorkingWeek {
  if (!Array.isArray(week) || week.length !== 7) return [...DEFAULT_WORKING_WEEK];
  const cleaned = week.map((day) => (day === 1 || day === 0.5 ? day : 0));
  return cleaned.some((day) => day > 0) ? cleaned : [...DEFAULT_WORKING_WEEK];
}

export function matchWorkingWeekPreset(week: readonly number[]): string {
  const preset = WORKING_WEEK_PRESETS.find((item) => item.week.every((day, index) => day === week[index]));
  return preset?.value ?? CUSTOM_WORKING_WEEK;
}

export function nextDayWeight(weight: number): number {
  if (weight === 1) return 0.5;
  if (weight === 0.5) return 0;
  return 1;
}

export function workingDaysPerWeek(week: readonly number[]): number {
  return week.reduce((total, day) => total + day, 0);
}

export function countWorkingDays(start: Date, end: Date, week?: readonly number[] | null): number {
  const weights = resolveWorkingWeek(week);
  let total = 0;
  for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    total += weights[day.getDay()];
  }
  return total;
}
