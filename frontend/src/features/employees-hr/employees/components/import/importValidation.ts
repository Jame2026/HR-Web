import { normalizePhone } from "@/lib/phoneUtils";
import type { ParsedEmployeeRow } from "./types";

export interface ExistingImportEmployee { employee_code?: string | null; email?: string | null; phone?: string | null }
const key = (value?: string | null) => value?.trim().toLowerCase() || "";
const conflict = /^(Employee ID|Email|Phone) (already exists|is duplicated)/;

export function validateImportedEmployees(rows: ParsedEmployeeRow[], existing: ExistingImportEmployee[]): ParsedEmployeeRow[] {
  const identifiers = [
    { label: "Employee ID", value: (row: ParsedEmployeeRow) => key(row.employeeCode), current: (row: ExistingImportEmployee) => key(row.employee_code) },
    { label: "Email", value: (row: ParsedEmployeeRow) => key(row.email), current: (row: ExistingImportEmployee) => key(row.email) },
    { label: "Phone", value: (row: ParsedEmployeeRow) => row.phone ? normalizePhone(row.phone) : "", current: (row: ExistingImportEmployee) => row.phone ? normalizePhone(row.phone) : "" },
  ].map(identifier => ({ ...identifier, existing: new Set(existing.map(identifier.current).filter(Boolean)), counts: rows.reduce((counts, row) => {
    const value = identifier.value(row);
    if (value) counts.set(value, (counts.get(value) || 0) + 1);
    return counts;
  }, new Map<string, number>()) }));
  return rows.map(row => {
    const errors = row.errors.filter(error => !conflict.test(error) && error !== "Invalid email address" && error !== "Invalid phone number");
    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) errors.push("Invalid email address");
    if (row.phone && (!/^[+\d\s().-]+$/.test(row.phone) || normalizePhone(row.phone).length < 7)) errors.push("Invalid phone number");
    for (const identifier of identifiers) {
      const value = identifier.value(row);
      if (value && identifier.existing.has(value)) errors.push(`${identifier.label} already exists`);
      if (value && identifier.counts.get(value)! > 1) errors.push(`${identifier.label} is duplicated in this file`);
    }
    return { ...row, errors, isValid: errors.length === 0 };
  });
}
