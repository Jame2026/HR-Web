const padDatePart = (value: number) => value.toString().padStart(2, "0");

export const getCurrentDmyDatePlaceholder = (date = new Date()): string =>
  `${padDatePart(date.getDate())}/${padDatePart(date.getMonth() + 1)}/${date.getFullYear()}`;

export const getCurrentIsoDatePlaceholder = (date = new Date()): string =>
  `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;

export const getCurrentYearPlaceholder = (date = new Date()): string =>
  date.getFullYear().toString();
