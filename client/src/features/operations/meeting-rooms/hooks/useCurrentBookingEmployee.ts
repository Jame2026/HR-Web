import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { BookingEmployee } from "../types";

export function useCurrentBookingEmployee(
  email: string | undefined | null,
  isPartnerBranchBlocked: boolean,
  targetBranch: string
) {
  const [employeeId, setEmployeeId] = useState<string>("");
  const [currentEmployee, setCurrentEmployee] = useState<BookingEmployee | null>(null);

  useEffect(() => {
    if (!email || isPartnerBranchBlocked) {
      setCurrentEmployee(null);
      setEmployeeId("");
      return;
    }

    void api.get<BookingEmployee | null>("/employees/me").then((employee) => {
      if (!employee) {
        setCurrentEmployee(null);
        setEmployeeId("");
        return;
      }
      if (targetBranch && targetBranch !== "all" && employee.branch_id && employee.branch_id !== targetBranch) {
        setCurrentEmployee(null);
        setEmployeeId("");
        return;
      }
      setEmployeeId(employee.id || "");
      setCurrentEmployee(employee);
    }).catch(() => {
      setCurrentEmployee(null);
      setEmployeeId("");
    });
  }, [email, isPartnerBranchBlocked, targetBranch]);

  return { employeeId, currentEmployee };
}
