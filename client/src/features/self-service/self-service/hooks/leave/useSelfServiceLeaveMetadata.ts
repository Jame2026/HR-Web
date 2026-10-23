import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import type { Employee, LeaveTypePolicy } from "@/features/time-attendance/leave/types";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";

interface UseLeaveMetadataParams {
  employeeId: string;
  initialEmployee?: Employee | null;
}

export function useSelfServiceLeaveMetadata({
  employeeId,
  initialEmployee,
}: UseLeaveMetadataParams) {
  const [entitlement, setEntitlement] = useState(18);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(
    initialEmployee || null
  );
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [myApproverName, setMyApproverName] = useState<string>("");
  const [hrApprovers, setHrApprovers] = useState<Employee[]>([]);
  const [leaveTypePolicies, setLeaveTypePolicies] = useState<LeaveTypePolicy[]>([]);
  const initialEmpRef = useRef(initialEmployee);
  initialEmpRef.current = initialEmployee;

  useEffect(() => {
    if (!employeeId) return;
    let isMounted = true;

    async function load() {
      try {
        let activeEmp = initialEmpRef.current || null;
        if (!activeEmp) {
          const FULL_FIELDS =
            "id, first_name, last_name, display_name, full_name, gender, role, position, department, division, site, bu_full_name, code_bu, join_date, start_date, employment_type, contract_type, nationality, annual_leave_days, avatar_url, branch_id, email, reports_to, line_manager, head_of_department, head_of_department_id, employee_code, biometric_user_id, phone, branches(id, name)";

          const { data: empData } = await supabase
            .from("employees")
            .select(FULL_FIELDS)
            .eq("id", employeeId)
            .maybeSingle();

          if (!isMounted) return;
          activeEmp = empData as Employee | null;
        }

        if (activeEmp && isMounted) {
          setCurrentEmployee(activeEmp);
          setEntitlement(activeEmp.annual_leave_days ?? 18);
        }

        let mgr: Employee | null = null;
        if (activeEmp?.reports_to) {
          const { data: mgrData } = await supabase
            .from("employees")
            .select("id, first_name, last_name, display_name, full_name, role, department, avatar_url, email, branch_id, employee_code, biometric_user_id")
            .eq("id", activeEmp.reports_to)
            .maybeSingle();
          if (mgrData && isMounted) {
            mgr = mgrData as Employee;
            const approver = formatKhmerFullName(mgrData);
            setMyApproverName(approver);
          }
        }

        const [{ data: hrStaff }, { data: policies }] = await Promise.all([
          supabase
            .from("employees")
            .select("id, first_name, last_name, display_name, full_name, role, department, avatar_url, email, branch_id, employee_code, biometric_user_id")
            .or("department.ilike.%hr%,role.ilike.%hr%")
            .is("deleted_at", null)
            .order("first_name"),
          supabase
            .from("leave_type_policies")
            .select("type, default_days"),
        ]);

        if (hrStaff && isMounted) setHrApprovers(hrStaff as Employee[]);
        if (policies && isMounted) setLeaveTypePolicies(policies as LeaveTypePolicy[]);

        if (isMounted) {
          const combined = [
            ...(activeEmp ? [activeEmp] : []),
            ...(mgr ? [mgr] : []),
            ...((hrStaff as Employee[]) || []),
          ];
          const uniqueStaff = Array.from(new Map(combined.map((item) => [item.id, item])).values());
          setAllEmployees(uniqueStaff);
        }
      } catch (err) {
        console.error("Error loading leave context metadata:", err);
      }
    }

    load();
    return () => { isMounted = false; };
  }, [employeeId]);

  return {
    entitlement,
    currentEmployee,
    allEmployees,
    myApproverName,
    hrApprovers,
    leaveTypePolicies,
  };
}
