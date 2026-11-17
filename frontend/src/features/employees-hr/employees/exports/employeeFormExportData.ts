import type { EmployeeFormState } from "../types";
import { EMPLOYEE_FORM_EXPORT_STRUCTURE, EMPLOYEE_FORM_FIELD_LABELS, EMPLOYEE_FORM_RECORD_LABELS } from "./employeeFormExportStructure";

export interface EmployeeFormExportRow {
  field: string;
  value: string;
}

export interface EmployeeFormExportSection {
  title: string;
  rows: EmployeeFormExportRow[];
}

const label = (key: string) => key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  .replace(/\bNssf\b/g, "NSSF").replace(/\bId\b/g, "ID").replace(/\bUrl\b/g, "URL");

function appendRows(rows: EmployeeFormExportRow[], value: unknown, path: string, recordLabels: Record<string, string> = {}) {
  if (Array.isArray(value)) {
    if (!value.length) rows.push({ field: path, value: "—" });
    value.forEach((item, index) => appendRows(rows, item, `${path} ${index + 1}`, recordLabels));
  } else if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (!entries.length) rows.push({ field: path, value: "—" });
    const orderedKeys = [...new Set([...Object.keys(recordLabels).filter((key) => key in value), ...entries.map(([key]) => key)])];
    orderedKeys.forEach((key) => appendRows(rows, (value as Record<string, unknown>)[key], `${path} / ${recordLabels[key] || label(key)}`));
  } else {
    rows.push({ field: path, value: typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "").trim() || "—" });
  }
}

/** One sectioned snapshot shared by PDF and Word, including nested records and attachments. */
export function getEmployeeFormExportSections(form: EmployeeFormState): EmployeeFormExportSection[] {
  const snapshot = {
    ...form,
    nssf_info: form.nssf_info || form.register_nssf ? {
      ...form.nssf_info,
      joining_date: form.join_date || form.start_date || "",
    } : form.nssf_info,
  };
  const values: Record<string, unknown> = snapshot;
  const usedKeys = new Set<string>();
  const sections: EmployeeFormExportSection[] = [];
  for (const section of EMPLOYEE_FORM_EXPORT_STRUCTURE) {
    const rows: EmployeeFormExportRow[] = [];
    for (const key of section.keys) {
      usedKeys.add(key);
      if (Object.hasOwn(values, key)) {
        const value = key === "is_resident" && typeof values[key] === "boolean"
          ? (values[key] ? "Resident" : "Non-Resident") : values[key];
        appendRows(rows, value, EMPLOYEE_FORM_FIELD_LABELS[key] || label(key), EMPLOYEE_FORM_RECORD_LABELS[key]);
      }
    }
    if (!section.supplemental || rows.length) {
      sections.push({ title: section.title, rows: rows.length ? rows : [{ field: section.title, value: "—" }] });
    }
  }
  const additional: EmployeeFormExportRow[] = [];
  Object.entries(values).filter(([key]) => !usedKeys.has(key)).forEach(([key, value]) => appendRows(additional, value, label(key)));
  if (additional.length) sections.push({ title: "Additional Information", rows: additional });
  return sections;
}

export function getEmployeeFormExportRows(form: EmployeeFormState): EmployeeFormExportRow[] {
  return getEmployeeFormExportSections(form).flatMap((section) => section.rows);
}

export function escapeEmployeeExportHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}
