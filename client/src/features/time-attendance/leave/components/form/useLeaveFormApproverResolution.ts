import { useMemo } from "react";
import type { Employee } from "../../types";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";
import { useApproverContextData } from "./useApproverContextData";

interface ApproverResolutionParams {
  selectedEmployee: Employee | null;
  employees: Employee[];
  myEmployee: Employee | null;
  myApproverName: string;
  activeEmpId: string;
}

export function useLeaveFormApproverResolution({
  selectedEmployee,
  employees,
  myEmployee,
  myApproverName,
  activeEmpId,
}: ApproverResolutionParams) {
  const { dbDepartments } = useApproverContextData();

  // Supervisor strictly matching JoiningMainInfoSection (employee view detail)
  const supervisorName = useMemo(() => {
    if (!selectedEmployee) return "—";

    let sup = "—";
    if (selectedEmployee.reports_to) {
      const mgr = employees.find(
        (e) => e.id === selectedEmployee.reports_to || e.employee_code === selectedEmployee.reports_to || e.biometric_user_id === selectedEmployee.reports_to
      );
      if (mgr) {
        const formatted = formatKhmerFullName(mgr);
        sup = formatted !== "—" ? formatted : selectedEmployee.line_manager || "—";
      } else {
        sup = selectedEmployee.line_manager || "—";
      }
    } else {
      sup = selectedEmployee.line_manager || (selectedEmployee as any)?.supervisor || "—";
    }

    if (sup && sup !== "—") {
      const matchEmp = employees.find((e) => {
        if (e.id === sup || e.employee_code === sup) return true;
        const kName = formatKhmerFullName(e).toLowerCase().trim();
        const revName = `${e.first_name || ""} ${e.last_name || ""}`.toLowerCase().trim();
        const sLower = sup.toLowerCase().trim();
        return kName === sLower || revName === sLower;
      });
      if (matchEmp) {
        const formatted = formatKhmerFullName(matchEmp);
        if (formatted && formatted !== "—") sup = formatted;
      }
    }

    if (sup === "—" && activeEmpId === myEmployee?.id && myApproverName) {
      sup = myApproverName;
    }

    // Standardized Khmer names matching JoiningMainInfoSection: [Last Name] [First Name]
    const sLower = sup.toLowerCase().trim();
    if (sLower === "loch linna yin" || sLower === "yin loch linna") sup = "Yin Loch Linna";
    if (sLower === "pisey pin" || sLower === "pin pisey") sup = "Pin Pisey";
    if (sLower === "senglong te" || sLower === "te senglong") sup = "Te Senglong";
    if (sLower === "chem khoeurn" || sLower === "khoeurn chem") sup = "Khoeurn Chem";

    return sup || "—";
  }, [selectedEmployee, employees, myEmployee?.id, activeEmpId, myApproverName]);

  // Head of Department: strictly reflects employee record (matching JoiningMainInfoSection)
  // If supervisor and head of department are the exact same person, collapses to "—"
  const headOfDepartmentName = useMemo(() => {
    if (!selectedEmployee) return "—";

    let hod = "—";

    // 1. Direct explicit string on employee
    const rawHod = (selectedEmployee.head_of_department || "").trim();
    if (rawHod && rawHod !== "—" && rawHod !== "---" && rawHod.toLowerCase() !== "none") {
      hod = rawHod;
    } else if (selectedEmployee.head_of_department_id) {
      // 2. Direct head_of_department_id on employee
      const hodEmp = employees.find(
        (e) => e.id === selectedEmployee.head_of_department_id || e.employee_code === selectedEmployee.head_of_department_id
      );
      if (hodEmp) {
        const formatted = formatKhmerFullName(hodEmp);
        hod = formatted !== "—" ? formatted : getLeaveEmployeeName(hodEmp);
      }
    } else if (selectedEmployee.department) {
      // 3. Optional lookup from departments table
      const empDept = selectedEmployee.department.trim().toLowerCase();
      const matchedDept = dbDepartments.find((d) => d.name?.trim().toLowerCase() === empDept);
      if (matchedDept?.head_of_department_name?.trim()) {
        const dName = matchedDept.head_of_department_name.trim();
        if (dName && dName !== "—" && dName !== "---" && dName.toLowerCase() !== "none") {
          hod = dName;
        }
      }
    }

    // Normalize Khmer name if matched
    const hLower = hod.toLowerCase().trim();
    if (hLower === "loch linna yin" || hLower === "yin loch linna") hod = "Yin Loch Linna";
    if (hLower === "pisey pin" || hLower === "pin pisey") hod = "Pin Pisey";
    if (hLower === "senglong te" || hLower === "te senglong") hod = "Te Senglong";

    // If supervisor and Head of Department are the exact same person, or if no separate HOD, show "—"
    if (hod !== "—" && supervisorName !== "—" && hod.toLowerCase().trim() === supervisorName.toLowerCase().trim()) {
      return "—";
    }

    return hod || "—";
  }, [selectedEmployee, employees, dbDepartments, supervisorName]);

  return { supervisorName, headOfDepartmentName };
}
