import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo } from "react";

export interface FullEmployee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  employee_code?: string | null;
  biometric_user_id?: string | null;
  role?: string | null;
  position?: string | null;
  employee_level?: string | null;
  department?: string | null;
  division?: string | null;
  avatar_url?: string | null;
  join_date?: string | null;
  reports_to?: string | null;
  branch_id?: string | null;
  status?: string | null;
  basic_salary?: number | string | null;
  contract_rate?: number | string | null;
  contract_rate_currency?: string | null;
  contract_rate_frequency?: string | null;
  tax_method?: string | null;
  contract_type?: string | null;
  employment_type?: string | null;
  site?: string | null;
  branches?: { name: string } | null;
  work_locations?: { name: string } | null;
}

interface CellLeaveEmployeeCardProps {
  employee: FullEmployee | null;
  fallbackName: string;
  empCode: string;
  supervisorName: string;
  siteName: string;
  joinDateDisplay: string;
}

export const CellLeaveEmployeeCard = memo(function CellLeaveEmployeeCard({
  employee,
  fallbackName,
  empCode,
  supervisorName,
  siteName,
  joinDateDisplay,
}: CellLeaveEmployeeCardProps) {
  const $ui = useAppUiText();
  const [showRateSalary, setShowRateSalary] = useState(false);

  const rawSalary = employee?.basic_salary ?? employee?.contract_rate ?? null;
  const currency = employee?.contract_rate_currency || "USD";
  const numSalary = rawSalary !== null && rawSalary !== undefined && rawSalary !== "" ? Number(rawSalary) : null;
  const formattedSalary = numSalary !== null && !Number.isNaN(numSalary) ? `${currency} ${numSalary.toFixed(2)}` : `${currency} —`;
  const frequency = employee?.contract_rate_frequency || "Monthly";
  const taxMethod = employee?.tax_method || "Gross";
  const empType = employee?.employment_type || "FULL-TIME";
  const contractType = employee?.contract_type || "PERMANENT (UDC)";

  return (
    <div className="sm:ml-[25%] bg-white border border-border rounded-xl p-5 shadow-2xs">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <div className="flex flex-col items-center shrink-0">
          <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-muted border-2 border-border flex items-center justify-center overflow-hidden text-muted-foreground">
            {employee?.avatar_url ? (
              <img src={employee.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <svg className="w-20 h-20 fill-current text-slate-300 dark:text-muted-foreground" viewBox="0 0 24 24">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
            )}
          </div>
          <span className="mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white bg-[#10b981] shadow-2xs uppercase tracking-tight">{$ui("Employed")}</span>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-3.5 text-xs">
          <div>
            <h4 className="font-bold text-foreground text-[13px] leading-tight mb-2">
              {employee ? (employee.display_name?.trim() || employee.full_name?.trim() || $ui("{{value0}} {{value1}}", { value0: (employee.last_name), value1: (employee.first_name) })) : fallbackName}
            </h4>
            <div className="mb-2">
              <p className="font-medium text-foreground">{empCode}</p>
              <p className="text-[10px] text-muted-foreground">{$ui("Employee Code")}</p>
            </div>
            <div className="mb-2">
              <p className="font-medium text-foreground leading-tight">
                {employee?.role || $ui("Accounting Manager")}
              </p>
              <p className="text-[10px] text-muted-foreground">{$ui("Position")}</p>
            </div>
            <div>
              <p className="font-bold text-foreground uppercase tracking-tight">
                {employee?.department || $ui("FINANCE AND ACCOUNTING")}
              </p>
              <p className="text-[10px] text-muted-foreground">{$ui("Department")}</p>
            </div>
          </div>

          <div className="sm:pt-6">
            <div className="mb-2">
              <p className="font-medium text-foreground">{supervisorName}</p>
              <p className="text-[10px] text-muted-foreground">{$ui("Supervisor")}</p>
            </div>
            <div className="mb-2">
              <p className="font-medium text-foreground uppercase">{empType}</p>
              <p className="text-[10px] text-muted-foreground">{$ui("Employee Type")}</p>
            </div>
            <div>
              <p className="font-medium text-foreground uppercase">{contractType}</p>
              <p className="text-[10px] text-muted-foreground">{$ui("Contract Type")}</p>
            </div>
          </div>

          <div className="sm:pt-6">
            <div className="mb-2">
              <p className="font-medium text-foreground">{siteName}</p>
              <p className="text-[10px] text-muted-foreground">{$ui("Site")}</p>
            </div>
            <div className="mb-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-medium text-foreground">
                  {showRateSalary ? formattedSalary : $ui("{{value0}} *****", { value0: (currency) })}
                </span>
                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold text-white bg-[#3b82f6]">
                  {frequency}
                </span>
                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold text-white bg-[#2563eb]">
                  {taxMethod}
                </span>
                <button
                  type="button"
                  onClick={() => setShowRateSalary((p) => !p)}
                  className="text-muted-foreground hover:text-foreground dark:hover:text-slate-300 ml-0.5 cursor-pointer"
                  title={showRateSalary ? $ui("Hide Rate") : $ui("Show Rate")}
                >
                  <i className={`ri-eye-${showRateSalary ? "off-" : ""}line text-xs`} />
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">{$ui("Rate")}</p>
            </div>
            <div>
              <p className="font-medium text-foreground">{joinDateDisplay}</p>
              <p className="text-[10px] text-muted-foreground">{$ui("Joining Date")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
