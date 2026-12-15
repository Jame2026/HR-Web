export interface ImportEmployeeReference {
  id: string;
  employee_code?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  display_name?: string | null;
  kh_name?: string | null;
}

function toScalarText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

export function normalizeImportEmployeeName(value: unknown): string {
  return toScalarText(value)
    .normalize("NFKC")
    .trim()
    .replace(/^(?:(?:mr|mrs|ms|miss|dr|prof)\.?|លោកស្រី|លោក|អ្នកស្រី|នាង)\s+/iu, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function matchImportEmployeeByName<T extends ImportEmployeeReference>(
  value: unknown,
  employees: T[],
): T | undefined {
  const raw = toScalarText(value).trim();
  if (!raw || ["—", "-", "n/a", "none"].includes(raw.toLowerCase())) return undefined;
  const normalized = normalizeImportEmployeeName(raw);
  if (!normalized) return undefined;

  const matches = employees.filter((employee) => {
    const names = [
      employee.id,
      employee.employee_code,
      employee.full_name,
      employee.display_name,
      employee.kh_name,
      `${employee.first_name || ""} ${employee.last_name || ""}`,
      `${employee.last_name || ""} ${employee.first_name || ""}`,
    ];
    return names.some((name) => normalizeImportEmployeeName(name) === normalized);
  });
  return matches.length === 1 ? matches[0] : undefined;
}
