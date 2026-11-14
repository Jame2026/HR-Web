import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { EmployeeExit } from "../types";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";
import { getBranchCode } from "@/features/employees-hr";
import { ExitTableRowMenu } from "./ExitTableRowMenu";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import type { ExitStatusTypeSetting } from "../settings/types";

interface ExitTableRowProps {
  exitItem: EmployeeExit;
  index: number;
  showSalary?: boolean;
  canManage?: boolean;
  openDropdownId: string | null;
  actionRef: React.RefObject<HTMLTableCellElement | null>;
  onToggleDropdown: (id: string) => void;
  onView: (exit: EmployeeExit) => void;
  onEdit: (exit: EmployeeExit) => void;
  onDelete: (id: string) => void;
  onInterview?: (exit: EmployeeExit) => void;
  onRecover?: (exit: EmployeeExit) => void;
  statusTypes?: ExitStatusTypeSetting[];
}

const formatDate = (d?: string | null) => {
  if (!d) return "-";
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return d;
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  } catch {
    return d;
  }
};

export const ExitTableRow: React.FC<ExitTableRowProps> = ({
  exitItem: ex,
  index,
  showSalary = false,
  canManage = false,
  openDropdownId,
  actionRef,
  onToggleDropdown,
  onView,
  onEdit,
  onDelete,
  onInterview,
  onRecover,
  statusTypes,
}) => {
  const $ui = useAppUiText();
  const emp = ex.employees as any;
  const fullName = formatKhmerFullName(emp);

  const buName = emp?.branches?.name || emp?.bu_full_name || emp?.company || "";
  const buCode = emp?.code_bu || (buName ? getBranchCode(buName) : "HQ");
  const employeeCode = emp?.employee_code || emp?.candidate_code || emp?.id?.slice(0, 8) || "";
  const division = emp?.division || "N/A";
  const department = (emp?.department || "—").toUpperCase();
  const siteName = emp?.work_locations?.name || emp?.site || buCode || "";
  const position = emp?.role || emp?.position || "Staff";
  const empType = emp?.employment_type || "FULL-TIME";
  const contractType = (emp?.contract_type || "PERMANENT (UDC)").toUpperCase();
  const contractStart = formatDate(emp?.contract_start_date || emp?.join_date || emp?.start_date);
  const contractEnd = emp?.contract_end_date ? formatDate(emp?.contract_end_date) : "Never";
  const contractPeriod = `${contractStart} - ${contractEnd}`;
  const rawSalary = emp?.contract_rate ?? emp?.basic_salary ?? "0";
  const salaryFreq = emp?.contract_rate_frequency || "Monthly";
  const salaryStruct = emp?.contract_rate_type || "Gross";
  const reasonText = ex.reason_description || ex.reason_type || "Personal Reason";
  const employeeStatus = String(emp?.status || "").trim();
  const statusLabel = employeeStatus
    ? employeeStatus.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter: string) => letter.toUpperCase())
    : ex.status === "cancelled" ? "Cancelled" : "Recorded";
  const statusSetting = statusTypes?.find((item) => item.name.toLowerCase().replace(/[\s-]+/g, "_") === String(emp?.status || "").toLowerCase().replace(/[\s-]+/g, "_"));
  const statusStyle = ex.is_status_recovery && String(emp?.status).toLowerCase() === "suspended"
    ? "bg-amber-100 text-amber-800"
    : ex.is_status_recovery
      ? "bg-muted text-foreground"
      : ex.status === "cancelled" ? "bg-rose-100 text-rose-700" : "bg-[#2ecc71] text-white";

  return (
    <tr className="hover:bg-primary/3 dark:hover:bg-slate-800/50 transition-colors border-b border-border text-xs text-foreground">
      <td className="py-2.5 px-2 text-center text-muted-foreground font-medium">{index + 1}</td>
      <td className="py-2.5 px-3 text-foreground whitespace-nowrap font-normal">{$ui(formatDate(ex.last_working_day))}</td>
      <td className="py-2.5 px-3 whitespace-nowrap font-normal text-foreground capitalize">{ex.exit_type?.replace(/_/g, " ") || $ui("Resignation")}</td>
      <td className="py-2.5 px-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-muted text-foreground border border-border shrink-0 flex items-center justify-center font-bold text-[11px]">
            {emp?.avatar_url ? <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" /> : <DefaultAvatarSvg />}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-foreground truncate leading-snug text-xs">{fullName}</p>
            <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.2 rounded border border-border bg-muted text-[10px] text-foreground font-mono">
              <i className="ri-global-line text-[10px] text-muted-foreground" />
              <span>{buName || buCode} {employeeCode}</span>
            </span>
          </div>
        </div>
      </td>
      <td className="py-2.5 px-3">
        <p className="font-medium text-foreground truncate">{position}</p>
        <span className="inline-block mt-0.5 text-[9px] font-semibold px-1.5 py-0.2 rounded border border-input text-muted-foreground bg-white leading-tight">{empType}</span>
      </td>
      <td className="py-2.5 px-3"><p className="font-medium text-foreground truncate text-[11px]">{division}</p></td>
      <td className="py-2.5 px-3">
        <p className="font-bold text-foreground uppercase text-[11px] truncate">{department}</p>
        {siteName && (
          <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.2 rounded border border-border bg-muted text-[10px] text-foreground font-mono">
            <i className="ri-building-line text-[10px] text-muted-foreground" />
            <span>{siteName}</span>
          </span>
        )}
      </td>
      <td className="py-2.5 px-3">
        <p className="font-medium text-foreground truncate text-[11px]">{contractType}</p>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap block mt-0.5">{contractPeriod}</span>
      </td>
      <td className="py-2.5 px-3">
        <p className="font-mono text-foreground font-semibold text-xs tracking-wider">{showSalary ? $ui("{{value0}} USD", { value0: (rawSalary) }) : "*****"}</p>
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-[2px] bg-[#5b9bd5] text-white leading-tight whitespace-nowrap">{salaryFreq}</span>
          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-[2px] bg-[#5b9bd5] text-white leading-tight whitespace-nowrap">{salaryStruct}</span>
        </div>
      </td>
      <td className="py-2.5 px-3 max-w-[160px]"><p className="font-normal text-foreground truncate text-xs" title={$ui(reasonText)}>{$ui(reasonText)}</p></td>
      <td className="py-2.5 px-3 text-muted-foreground text-xs">—</td>
      <td className="py-2.5 px-3"><span className={`inline-block text-[10px] font-medium px-2 py-0.5 rounded-[2px] ${statusSetting ? "" : statusStyle} leading-tight whitespace-nowrap`} style={statusSetting ? { color: statusSetting.color, backgroundColor: `${statusSetting.color}20` } : undefined}>{$ui(statusLabel)}</span></td>
      <ExitTableRowMenu
        exitItem={ex}
        isOpen={openDropdownId === ex.id}
        actionRef={actionRef}
        canManage={canManage}
        onToggle={onToggleDropdown}
        onView={onView}
        onEdit={onEdit}
        onDelete={onDelete}
        onInterview={onInterview}
        onRecover={onRecover}
        statusTypes={statusTypes}
      />
    </tr>
  );
};
