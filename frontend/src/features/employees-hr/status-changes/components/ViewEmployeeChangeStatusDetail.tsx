import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import type { EmployeeMovement } from "../types";
import { formatKhmerFullName, formatEmployeePosition } from "@/shared/lib/employeeName";
import { DetailEmployeeInfo } from "./detail/DetailEmployeeInfo";
import { DetailContractAndRateItems } from "./detail/DetailContractAndRateItems";
import { EmployeeMovementCard } from "@/features/employees-hr/employees/components/overview/movements/EmployeeMovementCard";
import { fetchMovementsByEmployeeId } from "../services/movementService";
import { calculateContractEndDate, getContractPeriodMonths } from "@/features/employees-hr/employees/utils/contractDateUtils";
import { displaySupervisorName, movementDisplayValues } from "@/features/employees-hr/employees/components/overview/movements/movementDisplayUtils";
import { useMergedRateItems } from "@/features/employees-hr/employees/settings/useMergedRateItems";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface ViewEmployeeChangeStatusDetailProps {
  movement: EmployeeMovement;
  onBack: () => void;
}

const formatDate = (d?: string | null) => {
  if (!d) return "—";
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return d;
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  } catch {
    return d;
  }
};

const resolveSalaryNum = (...candidates: any[]): string => {
  for (const c of candidates) {
    if (c !== null && c !== undefined && c !== "" && c !== "—" && !String(c).includes("*")) {
      const match = String(c).match(/[\d,.]+/);
      if (match) {
        const parsed = parseFloat(match[0].replace(/,/g, ""));
        if (!isNaN(parsed) && parsed > 0) {
          return parsed.toLocaleString(getUiLocale("en-US"), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
      }
    }
  }
  return "-";
};

export const ViewEmployeeChangeStatusDetail: React.FC<ViewEmployeeChangeStatusDetailProps> = ({
  movement,
  onBack,
}) => {
  const $ui = useAppUiText();
  const [showRate, setShowRate] = useState(false);
  const [allMovements, setAllMovements] = useState<EmployeeMovement[]>([movement]);
  const [selectedRecordId, setSelectedRecordId] = useState<string>(movement.id);
  const [viewAll, setViewAll] = useState<boolean>(false);

  useEffect(() => {
    if (!movement.employee_id) return;
    fetchMovementsByEmployeeId(movement.employee_id)
      .then((records) => {
        if (records && records.length > 0) {
          // Sort chronologically ascending (Join -> ... -> Latest)
          const sorted = [...records].sort((a, b) => {
            const tA = new Date(a.effective_date || a.created_at || 0).getTime();
            const tB = new Date(b.effective_date || b.created_at || 0).getTime();
            return tA - tB;
          });
          setAllMovements(sorted);
        }
      })
      .catch((err) => {
        console.warn("Failed to load employee movements:", err);
      });
  }, [movement.employee_id]);

  const activeMovement = allMovements.find((m) => m.id === selectedRecordId) || movement;
  const emp = activeMovement.employees || movement.employees;
  const fullName = formatKhmerFullName(emp);
  // Every change record renders its own saved snapshot, never today's employee row.
  const values = movementDisplayValues(activeMovement, emp);

  const employeeCode = (emp as any)?.employee_code || (emp as any)?.candidate_code || (emp as any)?.id?.slice(0, 8) || movement.employee_id?.slice(0, 8) || "-";
  // Position plus the level recorded on this change status (snapshot only, never today's row).
  const designation = formatEmployeePosition(values.position || values.role, values.employee_level) || "-";
  const department = (values.department || "-").toUpperCase();
  const supervisorName = displaySupervisorName(values.supervisor || values.line_manager || values.target_reports_to);
  const employmentType = (values.employment_type || "-").toUpperCase();
  const contractType = values.contract_type || "-";
  const siteName = values.site || "-";
  const joiningDate = formatDate((emp as any)?.join_date || (emp as any)?.start_date || activeMovement.effective_date);

  const salary = resolveSalaryNum(
    values.salary,
    values.new_salary,
    values.rate,
    values.contract_rate,
    values.basic_salary
  );

  const contractStart = formatDate(values.contract_effective_date || (emp as any)?.contract_start_date || (emp as any)?.start_date || activeMovement.effective_date);
  const contractEndValue = values.contract_end_date;
  let contractEnd = contractEndValue ? formatDate(contractEndValue) : "";
  if (!contractEnd || contractEnd === "—") {
    const computedEnd = calculateContractEndDate(
      values.contract_effective_date || (emp as any)?.start_date || activeMovement.effective_date,
      getContractPeriodMonths(contractType)
    );
    contractEnd = computedEnd ? formatDate(computedEnd) : "Ongoing";
  }

  // Amounts come from the record's own snapshot; names/order/remarks from the setup page.
  const rateItems = useMergedRateItems(Array.isArray(values.rate_items) ? values.rate_items : []);

  return (
    <div className="min-h-screen bg-white p-3 sm:p-4 lg:p-5 font-sans space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h1 className="text-xl font-normal text-foreground tracking-tight sm:text-2xl">{$ui("View Employee Change Status Detail")}</h1>
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
        >
          <AppIcon className="ri-arrow-left-line size-4" />
          <span>{$ui("Back")}</span>
        </Button>
      </div>

      <div className="space-y-6">
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
          <DetailEmployeeInfo
            emp={emp}
            fullName={fullName}
            employeeCode={employeeCode}
            designation={designation}
            department={department}
            supervisorName={supervisorName}
            employmentType={employmentType}
            contractType={contractType}
            siteName={siteName}
            joiningDate={joiningDate}
            salary={salary}
            showRate={showRate}
            onToggleRate={() => setShowRate(!showRate)}
          />
        </div>

        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2">
            <h2 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider">{$ui("CHANGE STATUS INFO")}{allMovements.length > 1 && $ui("({{value0}} Records)", { value0: (allMovements.length) })}
            </h2>

            {allMovements.length > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {allMovements.map((m) => {
                  const isSelected = !viewAll && m.id === activeMovement.id;
                  const label = m.title || m.movement_type?.replace(/_/g, " ") || "Record";
                  const date = formatDate(m.effective_date);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setViewAll(false);
                        setSelectedRecordId(m.id);
                      }}
                      className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-primary text-primary-foreground font-semibold shadow-2xs"
                          : "bg-muted hover:bg-slate-200 text-foreground font-normal"
                      }`}
                    >
                      {$ui(label)} ({date})
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setViewAll(!viewAll)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${
                    viewAll
                      ? "bg-primary text-primary-foreground font-semibold shadow-2xs"
                      : "bg-muted hover:bg-slate-200 text-foreground font-normal"
                  }`}
                >{$ui("View All")}</button>
              </div>
            )}
          </div>

          {viewAll ? (
            <div className="space-y-6">
              {allMovements.map((m, idx) => (
                <EmployeeMovementCard
                  key={m.id || idx}
                  movement={m}
                  employee={m.employees || emp}
                  isCurrent={idx === allMovements.length - 1}
                  privacyHidden={!showRate}
                />
              ))}
            </div>
          ) : (
            <EmployeeMovementCard
              movement={activeMovement}
              employee={emp}
              isCurrent={activeMovement.id === allMovements[allMovements.length - 1]?.id}
              privacyHidden={!showRate}
            />
          )}
        </div>

        <DetailContractAndRateItems
          contractType={contractType}
          contractPeriod={`${contractStart} - ${contractEnd}`}
          rateItems={rateItems}
          documentUrl={activeMovement.document_url || movement.document_url}
          documentName={activeMovement.document_name || movement.document_name}
        />
      </div>
    </div>
  );
};

