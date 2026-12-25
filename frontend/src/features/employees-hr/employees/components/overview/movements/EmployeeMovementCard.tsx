import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../../types";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { displaySupervisorName, formatMovementTitle, isMovementCurrentEligible, movementApplicationLabel, movementDisplayValues } from "./movementDisplayUtils";
import { isExitMovement } from "./exitMovements";
import { calculateContractEndDate, getContractPeriodMonths } from "../../../utils/contractDateUtils";

interface EmployeeMovementCardProps {
  movement: EmployeeMovement;
  employee?: Partial<Employee> | null;
  isCurrent?: boolean;
  privacyHidden?: boolean;
}

const formatDateHyphen = (d?: string | null): string => {
  if (!d) return "-";
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return d;
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${day}-${month}-${date.getFullYear()}`;
  } catch {
    return d;
  }
};

const formatEmploymentType = (val?: string | null): string => {
  if (!val) return "-";
  const upper = val.trim().toUpperCase();
  if (upper === "FULL-TIME" || upper === "FULL TIME") return "Full-Time";
  if (upper === "PART-TIME" || upper === "PART TIME") return "Part-Time";
  if (upper === "PROBATION") return "Probation";
  if (upper === "INTERNSHIP") return "Internship";
  if (upper === "CONTRACT") return "Contract";
  return val.trim();
};

const formatContractPeriod = (
  rawType?: string | null,
  rawStart?: string | null,
  rawEnd?: string | null,
  inferEnd = true,
): string => {
  let typeStr = rawType?.trim() || "-";
  if (/^2-year\s+fdc$/i.test(typeStr)) typeStr = "2-Year FDC";
  else if (/^1-year\s+fdc$/i.test(typeStr)) typeStr = "1-Year FDC";
  else if (/^3-year\s+fdc$/i.test(typeStr)) typeStr = "3-Year FDC";
  else if (/^udc$/i.test(typeStr)) typeStr = "UDC";

  const startDateFormatted = formatDateHyphen(rawStart);
  let endDateFormatted = rawEnd ? formatDateHyphen(rawEnd) : "";

  if (inferEnd && rawType && (!endDateFormatted || endDateFormatted === "-" || endDateFormatted === "—")) {
    const computedEnd = calculateContractEndDate(rawStart, getContractPeriodMonths(typeStr));
    if (computedEnd) endDateFormatted = formatDateHyphen(computedEnd);
  }

  if (!endDateFormatted || endDateFormatted === "-" || endDateFormatted === "—") {
    endDateFormatted = "-";
  }

  if (startDateFormatted === "-") {
    return typeStr;
  }

  return `${typeStr} : ${startDateFormatted} - ${endDateFormatted}`;
};

const formatPosition = (rawRole?: string | null, rawLevel?: string | null): string => {
  const role = rawRole?.trim() || "-";
  const level = rawLevel?.trim() || "";
  if (!level || role === "-") return role;
  if (role.toLowerCase().includes(`(${level.toLowerCase()})`)) return role;
  return `${role} (${level})`;
};

const resolveNum = (...candidates: unknown[]): number | null => {
  for (const value of candidates) {
    if (value == null || String(value).trim() === "") continue;
    const parsed = Number(String(value).replace(/,/g, ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

export const EmployeeMovementCard = memo(function EmployeeMovementCard({
  movement: m,
  employee,
  isCurrent: currentCandidate = false,
  privacyHidden = false,
}: EmployeeMovementCardProps) {
  const $ui = useAppUiText();
  const title = formatMovementTitle(m);
  const dateStr = formatDateHyphen(m.effective_date);
  // Tracked movements keep their saved snapshot; legacy records fall back to today's employee.
  const values = movementDisplayValues(m, employee);
  const isJoin = title.trim().toLowerCase() === "join";
  const missingJoinHistory = m.id === `join-${m.employee_id}` && Object.keys(values).length === 0;
  const isCurrent = currentCandidate && isMovementCurrentEligible(m);
  const applicationLabel = missingJoinHistory ? "Original joining details unavailable" : movementApplicationLabel(m);

  // A movement is a historical snapshot, not a view of today's employee.
  const division = values.division || "-";
  const rawDept = values.department || values.target_department || "-";
  const department = rawDept === "—" ? "-" : rawDept;
  const position = formatPosition(values.role || values.position || values.new_role, values.employee_level);
  const bu = values.bu || values.bu_full_name || "-";
  const rawContractStart = values.contract_start_date || values.contract_effective_date;
  const contractPeriod = formatContractPeriod(values.contract_type, rawContractStart, values.contract_end_date, !isJoin);
  const site = values.site || values.target_branch_name || "-";
  const empType = formatEmploymentType(values.employment_type);
  const supervisor = displaySupervisorName(values.supervisor || values.line_manager || values.target_reports_to);
  const head = values.head_of_department || "-";
  const hasDepartment = department !== "-" && department !== division;
  const headLabel = hasDepartment ? "Head of Department" : "Head of Division";

  const baseSalary = resolveNum(values.new_salary, values.salary, values.basic_salary, values.contract_rate, values.rate);
  const afterSalary = resolveNum(values.salary_after_probation, values.salary_after_contract, values.contract_rate_after, values.salary_after);
  const formatSalary = (salary: number | null) => salary == null ? "-" : salary.toLocaleString(getUiLocale("en-US"), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const salaryDisplay = formatSalary(baseSalary);
  const salaryAfterDisplay = formatSalary(afterSalary);
  const salaryCurrency = values.contract_rate_currency || values.currency || "";
  const salaryAfterCurrency = values.contract_rate_after_currency || "";
  const salaryBadge = values.payroll_structure || values.salary_type || values.contract_rate_type || "-";

  const remarks = m.remarks || "";
  const hasRemark = Boolean(remarks.trim());

  const lowerTitle = title.toLowerCase();
  const isExit =
    lowerTitle.includes("exit") ||
    lowerTitle.includes("resign") ||
    lowerTitle.includes("terminat");
  const isExitRecord = isExitMovement(m);
  const isTransfer = lowerTitle.includes("transfer");
  const isPromote = lowerTitle.includes("promot");
  const isProbation = lowerTitle.includes("probation");

  const accentBorder = isExit
    ? "border-l-4 border-l-rose-500"
    : isCurrent
    ? "border-l-4 border-l-[#00a884]"
    : isTransfer
    ? "border-l-4 border-l-sky-500"
    : isPromote || isProbation
    ? "border-l-4 border-l-indigo-500"
    : "border-l-4 border-l-[#00a884]";

  return (
    <div
      className={`bg-white border border-border rounded-sm sm:rounded-md pl-4 pr-5 py-3.5 relative shadow-xs ${accentBorder}`}
    >
      {/* Card Header */}
      <div className="flex items-center gap-2 mb-3.5 flex-wrap">
        <strong className="font-bold text-xs text-foreground">
          {isExitRecord ? $ui("Exit") : title}
        </strong>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground font-normal">
          <i className="ri-calendar-line text-xs" />
          {dateStr}
        </span>
        {isCurrent ? (
          <span className="px-2 py-0.5 text-[10px] font-normal text-white bg-[#00a884] rounded shadow-2xs">{$ui("Current")}</span>
        ) : applicationLabel ? (
          <span className="px-2 py-0.5 text-[10px] font-normal text-muted-foreground bg-muted rounded shadow-2xs">{$ui(applicationLabel)}</span>
        ) : null}
      </div>

      {isJoin && Object.keys(values).length === 0 ? (
        // No joining snapshot was stored, so there is nothing to show beyond the joining date.
        <div className="rounded border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
          {$ui("Joining details were not recorded for this employee. Joining date: {{value0}}", { value0: dateStr })}
        </div>
      ) : (
      /* 5-Column x 2-Row Data Grid */
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-y-3.5 gap-x-5 text-xs">
        {/* Row 1, Col 1: Division */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={division}>
            {division}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Division")}</p>
        </div>

        {/* Row 1, Col 2: Department */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={department}>
            {department}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Department")}</p>
        </div>

        {/* Row 1, Col 3: Position */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={position}>
            {position}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Position")}</p>
        </div>

        {/* Row 1, Col 4: Business Unit */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={bu}>
            {bu}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Business Unit")}</p>
        </div>

        {/* Row 1, Col 5: Contract Type */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={contractPeriod}>
            {contractPeriod}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Contract Type")}</p>
        </div>

        {/* Row 2, Col 1: Site */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={site}>
            {site}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Site")}</p>
        </div>

        {/* Row 2, Col 2: Employee Type */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={empType}>
            {empType}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Employee Type")}</p>
        </div>

        {/* Row 2, Col 3: Supervisor */}
        <div>
          <p className="font-normal text-foreground text-xs leading-snug break-words" title={supervisor}>
            {supervisor}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Supervisor")}</p>
          <p className="font-normal text-foreground text-xs leading-snug break-words mt-3.5" title={head}>
            {head}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui(headLabel)}</p>
        </div>

        {/* Row 2, Col 4: Salary */}
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-normal text-foreground text-xs">
              {salaryCurrency} {privacyHidden ? "*****" : salaryDisplay}
            </span>
            <span className="bg-[#0284c7] text-white text-[10px] font-normal px-1.5 py-0.5 rounded shadow-2xs">
              {salaryBadge}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Salary")}</p>
        </div>

        {/* Row 2, Col 5: Salary After Probation */}
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-normal text-foreground text-xs">
              {salaryAfterCurrency} {privacyHidden ? "*****" : salaryAfterDisplay}
            </span>
            <span className="bg-[#0284c7] text-white text-[10px] font-normal px-1.5 py-0.5 rounded shadow-2xs">
              {salaryBadge}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Salary After Probation")}</p>
        </div>
      </div>
      )}

      {/* Remark Footer */}
      {hasRemark && (
        <div className="text-[11px] text-foreground mt-2.5">
          <span className="font-normal text-foreground">{$ui("Remark:")}{" "}</span>
          <span>{remarks}</span>
        </div>
      )}
    </div>
  );
});
