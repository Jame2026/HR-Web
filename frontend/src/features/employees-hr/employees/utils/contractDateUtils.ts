export interface ContractTypeRef {
  name: string;
  period_months?: number | null;
  term?: string | null;
}

/**
 * Returns the duration in months for a given contract type.
 */
export function getContractPeriodMonths(
  contractTypeName?: string | null,
  contractTypesList?: ContractTypeRef[]
): number | null {
  if (!contractTypeName) return null;
  const lower = contractTypeName.toLowerCase().trim();

  // If permanent / UDC, there is no end date
  if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
    return null;
  }

  // 1. Look up in provided contract types list
  if (contractTypesList && contractTypesList.length > 0) {
    const matched = contractTypesList.find(
      (c) => c.name?.toLowerCase().trim() === lower
    );
    if (matched && typeof matched.period_months === "number" && matched.period_months > 0) {
      return matched.period_months;
    }
  }

  // 2. Parse from text pattern (e.g., "2-YEAR 3-MONTH FDC", "1-YEAR FDC", "3-MONTH FDC")
  let totalMonths = 0;
  let matchedAny = false;

  const yearMatch = lower.match(/(\d+)\s*[-_]?\s*(?:year|yr|y)/);
  if (yearMatch) {
    totalMonths += parseInt(yearMatch[1], 10) * 12;
    matchedAny = true;
  }

  const monthMatch = lower.match(/(\d+)\s*[-_]?\s*(?:month|mo|m)/);
  if (monthMatch) {
    totalMonths += parseInt(monthMatch[1], 10);
    matchedAny = true;
  }

  if (matchedAny) return totalMonths;

  if (lower.includes("probation")) return 3;
  if (lower.includes("intern")) return 3;

  return null;
}

/**
 * Calculates the contract end date based on a start date and period in months.
 * The end date is the day before the same date `months` later (a 1-year contract
 * starting 2026-11-18 ends 2027-11-17). Permanent/UDC contracts have no end date.
 * Returns ISO format string (YYYY-MM-DD).
 */
export function calculateContractEndDate(
  startDateStr?: string | null,
  months?: number | null
): string {
  if (!startDateStr || !months || months <= 0) return "";
  const clean = startDateStr.split("T")[0].trim();
  const parts = clean.split("-");
  if (parts.length !== 3) return "";

  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed
  const day = parseInt(parts[2], 10);

  if (isNaN(year) || isNaN(month) || isNaN(day)) return "";

  const d = new Date(year, month, day);
  const expectedMonth = (month + months) % 12;
  d.setMonth(month + months);

  // Handle month rollover (e.g. Jan 31 + 1 month -> set to last day of Feb)
  if (d.getMonth() !== ((expectedMonth + 12) % 12)) {
    d.setDate(0);
  }

  // The contract ends the day before the period completes.
  d.setDate(d.getDate() - 1);

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Formats ISO (YYYY-MM-DD) to DMY (DD/MM/YYYY).
 */
export function formatIsoToDmy(iso?: string | null): string {
  if (!iso) return "";
  const parts = iso.split("T")[0].split("-");
  if (parts.length === 3) {
    return `${parts[2].padStart(2, "0")}/${parts[1].padStart(2, "0")}/${parts[0]}`;
  }
  return iso;
}
