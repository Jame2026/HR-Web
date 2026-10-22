import { useMemo } from "react";
import type { Employee } from "../../types";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";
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
      if (sup && sup !== "—") {
        const matchEmp = employees.find((e) => e.id === sup || e.employee_code === sup);
        if (matchEmp) {
          const formatted = formatKhmerFullName(matchEmp);
          sup = formatted !== "—" ? formatted : getLeaveEmployeeName(matchEmp);
        }
      }
    }

    if (sup === "—" && activeEmpId === myEmployee?.id && myApproverName) {
      sup = myApproverName;
    }

    // Standardized Khmer names matching JoiningMainInfoSection
    if (sup.toLowerCase() === "pisey pin") sup = "Pin Pisey";
    if (sup.toLowerCase() === "senglong te") sup = "Te Senglong";
    if (sup.toLowerCase() === "chem khoeurn") sup = "Khoeurn Chem";

    return sup || "—";
  }, [selectedEmployee, employees, myEmployee?.id, activeEmpId, myApproverName]);

  // Head of Department dynamically resolved from employee detail OR departments table
  const headOfDepartmentName = useMemo(() => {
    if (!selectedEmployee) return "—";

    // 1. Direct explicit string on employee
    const rawHod = (selectedEmployee.head_of_department || "").trim();
    if (rawHod && rawHod !== "—" && rawHod !== "---" && rawHod.toLowerCase() !== "none") {
      return rawHod;
    }

    // 2. Direct head_of_department_id on employee
    if (selectedEmployee.head_of_department_id) {
      const hodEmp = employees.find(
        (e) => e.id === selectedEmployee.head_of_department_id || e.employee_code === selectedEmployee.head_of_department_id
      );
      if (hodEmp) {
        const formatted = formatKhmerFullName(hodEmp);
        if (formatted && formatted !== "—") return formatted;
        const name = getLeaveEmployeeName(hodEmp);
        if (name && name !== "Employee") return name;
      }
    }

    // 3. Dynamic lookup from departments table by employee's department
    if (selectedEmployee.department) {
      const empDept = selectedEmployee.department.trim().toLowerCase();
      const matchedDept = dbDepartments.find((d) => d.name?.trim().toLowerCase() === empDept);
      if (matchedDept?.head_of_department_name?.trim()) {
        const dName = matchedDept.head_of_department_name.trim();
        if (dName && dName !== "—" && dName !== "---" && dName.toLowerCase() !== "none") {
          return dName;
        }
      }
      if (matchedDept?.head_of_department_id) {
        const hodEmp = employees.find(
          (e) => e.id === matchedDept.head_of_department_id || e.employee_code === matchedDept.head_of_department_id
        );
        if (hodEmp) {
          const formatted = formatKhmerFullName(hodEmp);
          if (formatted && formatted !== "—") return formatted;
          const name = getLeaveEmployeeName(hodEmp);
          if (name && name !== "Employee") return name;
        }
      }
    }

    return "—";
  }, [selectedEmployee, employees, dbDepartments]);

  return { supervisorName, headOfDepartmentName };
}
