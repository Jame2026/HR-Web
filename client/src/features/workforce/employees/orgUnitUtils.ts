/**
 * Utility functions for department and division name formatting.
 *
 * Displays "Department: " and "Division: " in front of the name
 * for clear visibility in badges, pills, and summaries.
 *
 * Examples:
 * - "TECHNOLOGY & DEVELOPMENT" -> "Department: TECHNOLOGY & DEVELOPMENT"
 * - "FINANCE" -> "Division: FINANCE"
 */

export function cleanOrgUnitName(name?: string | null): string {
  if (!name) return "";
  let trimmed = name.trim();
  if (!trimmed || trimmed === "—" || trimmed === "-" || trimmed.toUpperCase() === "N/A") {
    return "";
  }
  // Strip any accidental leading "Department:" or "Division:" prefixes
  trimmed = trimmed.replace(/^(department|division|dept|div)[:\s-]+/i, "").trim();
  return trimmed;
}

export function formatDepartmentName(name?: string | null): string {
  const clean = cleanOrgUnitName(name);
  if (!clean) return "";
  return `Department: ${clean}`;
}

export function formatDivisionName(name?: string | null): string {
  const clean = cleanOrgUnitName(name);
  if (!clean) return "";
  return `Division: ${clean}`;
}
