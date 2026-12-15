import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { EmployeeMovement } from "../types";
import { MOVEMENT_TYPES } from "../constants";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";
import { formatKhmerFullName, formatEmployeePosition } from "@/shared/lib/employeeName";
import { MovementsTableRowMenu } from "./MovementsTableRowMenu";

interface MovementsTableRowProps {
  movement: EmployeeMovement;
  index: number;
  showSalary?: boolean;
  onSelectMovement: (m: EmployeeMovement) => void;
  onEditMovement?: (m: EmployeeMovement) => void;
  onDeleteMovement?: (m: EmployeeMovement) => void;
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

const formatSupervisor = (sup?: string | null) => {
  if (!sup || sup === "—") return "—";
  let s = String(sup).trim();
  if (s.toLowerCase() === "pisey pin") return "Pin Pisey";
  if (s.toLowerCase() === "senglong te") return "Te Senglong";
  if (s.toLowerCase() === "chem khoeurn") return "Khoeurn Chem";
  return s;
};

export const MovementsTableRow: React.FC<MovementsTableRowProps> = ({
  movement: m,
  index,
  showSalary = false,
  onSelectMovement,
  onEditMovement,
  onDeleteMovement,
}) => {
  const $ui = useAppUiText();
  const emp = m.employees;
  const typeConfig = MOVEMENT_TYPES[m.movement_type];
  const fullName = emp ? formatKhmerFullName(emp) : "—";
  const employeeCode = (emp as any)?.employee_code || (emp as any)?.candidate_code || (emp as any)?.biometric_user_id || "—";
  const division = m.new_values?.division || (emp as any)?.division || "—";
  const department = (m.new_values?.department || emp?.department || "—").toUpperCase();
  const employeeLevel = m.new_values?.employee_level || (emp as any)?.employee_level || (emp as any)?.level || "—";
  const rawPosition = m.new_values?.position || m.new_values?.role || (emp as any)?.position || emp?.role || "—";
  // Same level the Employee Level column shows, so the position reads "Senior HR & Admin Officer (Senior)".
  const position = formatEmployeePosition(rawPosition, employeeLevel === "—" ? null : employeeLevel);
  const buName = m.new_values?.bu || m.new_values?.branch_name || (emp as any)?.bu_full_name || emp?.branches?.name || "—";
  const site = m.new_values?.site || (emp as any)?.work_locations?.name || (emp as any)?.site || "—";
  const contractType = (m.new_values?.contract_type || (emp as any)?.contract_type || "—").toUpperCase();
  
  const contractStart = formatDate((emp as any)?.contract_start_date || (emp as any)?.contract_effective_date || (emp as any)?.join_date || (emp as any)?.start_date || m.effective_date);
  const contractEnd = (emp as any)?.contract_end_date ? formatDate((emp as any)?.contract_end_date) : "Ongoing";
  const contractDate = `${contractStart} - ${contractEnd}`;

  const employeeType = m.new_values?.employment_type || (emp as any)?.employment_type || "Full Time";
  const supervisor = formatSupervisor(m.new_values?.supervisor || m.new_values?.target_reports_to || (emp as any)?.line_manager || (emp as any)?.reports_to);
  const headOfDepartment = m.new_values?.head_of_department || (emp as any)?.head_of_department || "—";
  const salaryType = m.new_values?.salary_type || m.new_values?.payroll_structure || (emp as any)?.payroll_structure || "—";

  const salVal = m.new_values?.salary ?? m.new_values?.new_salary ?? (emp as any)?.contract_rate ?? (emp as any)?.basic_salary;
  const salary = salVal != null && !isNaN(Number(salVal)) ? (showSalary ? `${Number(salVal).toFixed(2)}` : "*****") : "—";

  const salAfterVal = m.new_values?.salary_after_contract ?? (emp as any)?.contract_rate_after;
  const salaryAfterProbation = salAfterVal != null && !isNaN(Number(salAfterVal)) && Number(salAfterVal) > 0 ? (showSalary ? `${Number(salAfterVal).toFixed(2)}` : "*****") : "—";

  return (
    <tr className="hover:bg-primary/3 dark:hover:bg-slate-800/50 transition-colors border-b border-border text-sm text-foreground whitespace-nowrap">
      <td className="py-3.5 px-3 text-center text-muted-foreground font-medium">
        {index + 1}
      </td>

      <td className="py-3.5 px-4 text-foreground">
        {$ui(formatDate(m.effective_date))}
      </td>

      <td className="py-3.5 px-4">
        <span className="inline-block px-2.5 py-1 rounded text-xs font-semibold bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
          {$ui(m.title || typeConfig?.label || m.movement_type?.replace(/_/g, " ") || "Change Status")}
        </span>
      </td>

      <td className="py-3.5 px-4 font-mono text-foreground text-sm">
        {employeeCode}
      </td>

      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-muted border border-border shrink-0 flex items-center justify-center font-bold text-xs">
            {emp?.avatar_url ? (
              <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <DefaultAvatarSvg />
            )}
          </div>
          <span className="font-semibold text-foreground">{fullName}</span>
        </div>
      </td>

      <td className="py-3.5 px-4 text-foreground">{division}</td>

      <td className="py-3.5 px-4 font-medium text-foreground">{department}</td>

      <td className="py-3.5 px-4 text-foreground">{position}</td>

      <td className="py-3.5 px-4 text-foreground">{buName}</td>

      <td className="py-3.5 px-4 text-foreground">{site}</td>

      <td className="py-3.5 px-4 font-medium text-foreground">{contractType}</td>

      <td className="py-3.5 px-4 text-xs text-muted-foreground">{contractDate}</td>

      <td className="py-3.5 px-4 text-foreground">{employeeLevel}</td>

      <td className="py-3.5 px-4 text-foreground">{employeeType}</td>

      <td className="py-3.5 px-4 text-foreground">{supervisor}</td>

      <td className="py-3.5 px-4 text-foreground">{headOfDepartment}</td>

      <td className="py-3.5 px-4 text-foreground">{salaryType}</td>

      <td className="py-3.5 px-4 font-mono text-foreground">{salary}</td>

      <td className="py-3.5 px-4 font-mono text-foreground">{salaryAfterProbation}</td>

      <td className="py-3.5 px-4 text-muted-foreground max-w-[180px] truncate" title={m.remarks || "—"}>
        {m.remarks || "—"}
      </td>

      <td className="py-3.5 px-4">
        <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-[2px] bg-[#2ecc71] text-white leading-tight">{$ui("Recorded")}</span>
      </td>

      <MovementsTableRowMenu
        movement={m}
        onSelect={onSelectMovement}
        onEdit={onEditMovement}
        onDelete={onDeleteMovement}
      />
    </tr>
  );
};
