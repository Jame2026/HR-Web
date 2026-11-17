export const EMPLOYEE_XLSX_RECORD_SEPARATOR = "\n";
type GroupedSpreadsheetValue = string | number | boolean | null | undefined;

const isBlank = (value: unknown) => value === undefined || value === null || value === "";

function displayValue(value: unknown): string {
  if (isBlank(value)) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value).replace(/\r?\n/g, " ");
}

/** Combines a repeatable section into its existing columns without adding rows or columns. */
export function groupedRecordValues(records: object[] | null | undefined, keys: string[]): GroupedSpreadsheetValue[] {
  if (!records?.length) return keys.map(() => "");
  return keys.map(key => {
    const values = records.map(record => (record as Record<string, GroupedSpreadsheetValue>)[key] ?? "");
    if (values.every(isBlank)) return "";
    if (values.length === 1) return values[0];
    return values.map((value, index) => `${index + 1}. ${displayValue(value)}`).join(EMPLOYEE_XLSX_RECORD_SEPARATOR);
  });
}

export function splitGroupedRecordValue(value: unknown): string[] {
  const text = String(value ?? "").trim();
  if (!text) return [""];
  const parts = text.split(/\r?\n/).map(part => part.trim());
  const numbered = parts.length > 1 && parts.every(part => /^\d+\.\s/.test(part));
  return numbered ? parts.map(part => part.replace(/^\d+\.\s/, "")) : parts;
}
