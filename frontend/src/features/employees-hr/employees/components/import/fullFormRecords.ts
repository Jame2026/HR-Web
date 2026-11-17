import { cleanKey, parseExcelDate, parseSalary } from "./fieldNormalizer";
import type { ImportColumn } from "./spreadsheetScanner";
import { fullFormFieldKey } from "./fullFormColumns";
import type { ColumnMappingState } from "./types";
import { splitGroupedRecordValue } from "../../exports/employeeFormXlsxRecords";

export function importCellText(value: unknown): string {
  const text = String(value ?? "").trim();
  return /^(—|-|N\/A|null|undefined)$/i.test(text) ? "" : text;
}

export function fullFormValue(row: Record<string, unknown>, section: string, label: string, mapping?: ColumnMappingState): string {
  const key = fullFormFieldKey(section, label);
  if (mapping && Object.hasOwn(mapping, key)) return importCellText(row[mapping[key]]);
  const column = (row.__columns as ImportColumn[]).find(item => cleanKey(item.section).startsWith(cleanKey(section)) && cleanKey(item.label) === cleanKey(label));
  return column ? importCellText(row[column.key]) : "";
}

export const importBoolean = (value: string) => /^(true|yes|1|tick|✓|resident)$/i.test(value.trim());

function convertRecordValue(key: string, rawValue: string, section: string, errors: string[]): unknown {
  const value = importCellText(rawValue);
  if (/^(date_of_birth|expiration_date|start_date|end_date)$/.test(key)) {
    const date = parseExcelDate(value);
    if (value && !date) errors.push(`Invalid date in ${section}: ${key}`);
    return date || "";
  }
  if (key === "tax_filing") return importBoolean(value);
  if (key === "rate") return value ? parseSalary(value) : "";
  return value;
}

const records = [
  { key: "bank_accounts", section: "Employee Bank Account", fields: { payment_method: "Disbursement Bank", account_number: "Bank Account Number" } },
  { key: "identifications", section: "Identification Info", fields: { identification_type: "Identification Type", identification_number: "National ID / Passport", expiration_date: "Expiration Date" } },
  { key: "emergency_contacts", section: "Emergency Contacts", fields: { contact_person: "Emergency Contact Name", relationship: "Emergency Contact Relationship", phone_number: "Emergency Contact Phone" } },
  { key: "family_members", section: "Family Member Info", fields: { name: "Name", relationship: "Relationship", date_of_birth: "Date of Birth", gender: "Gender", nationality: "Nationality", tax_filing: "Tax Filing", phone_number: "Phone Number", remark: "Remark" } },
  { key: "education_history", section: "Education History Info", fields: { institue: "Institute", subject: "Subject", degree: "Degree", start_date: "Start Date", end_date: "End Date", remark: "Remark" } },
  { key: "training_history", section: "Training History Info", fields: { institue: "Institute", subject: "Subject", start_date: "Start Date", end_date: "End Date", remark: "Remark" } },
  { key: "employment_history", section: "Employment History Info", fields: { company_name: "Company Name", start_date: "Start Date", end_date: "End Date", designation: "Position", supervisor_name: "Supervisor Name", supervisor_phone_number: "Supervisor Phone Number", remark: "Remark", rate: "Salary", reason_for_leaving: "Reason for Leaving" } },
  { key: "achievement_history", section: "Achievement & System Recognition Info", fields: { title: "Title", year_awarded: "Year", country: "Country", program_name: "Program / System Name", organizer_name: "Organizer / Issuer", remark: "Remark" } },
];

export function fullFormRecords(rows: Record<string, unknown>[], errors: string[], mapping?: ColumnMappingState): Record<string, unknown> {
  return Object.fromEntries(records.map(definition => [definition.key, rows.flatMap(row => {
    const entries = Object.entries(definition.fields).map(([key, label]) => [key, splitGroupedRecordValue(fullFormValue(row, definition.section, label, mapping))] as const);
    const count = Math.max(1, ...entries.map(([, values]) => values.length));
    return Array.from({ length: count }, (_, index) => index).flatMap(index => {
      if (!entries.some(([, values]) => importCellText(values[index] || "") !== "")) return [];
      return [Object.fromEntries(entries.map(([key, values]) => [key, convertRecordValue(key, values[index] || "", definition.section, errors)]))];
    });
  })]));
}
