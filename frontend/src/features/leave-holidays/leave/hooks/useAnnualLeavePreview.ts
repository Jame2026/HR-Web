import { useEffect, useState } from "react";
import type { LeaveFormData } from "../types";
import { calculateAnnualLeave } from "../services/leaveRequestService";
import { followsWorkSchedule, getLeaveTypeSlug } from "../services/leaveSettingsService";
import { calculateDays } from "../dateUtils";

export function useAnnualLeavePreview(employeeId: string, form: LeaveFormData) {
  const [result, setResult] = useState<{ days: number; error?: string; loading: boolean }>({ days: 0, loading: false });
  const { leave_type, start_date, end_date, annual_period, annual_start_time, annual_end_time } = form;
  useEffect(() => {
    if (!followsWorkSchedule(leave_type) || !employeeId || !start_date || !end_date || end_date < start_date) {
      setResult({ days: calculateDays(start_date, end_date), loading: false });
      return;
    }
    if (getLeaveTypeSlug(leave_type) === "annual" && annual_period === "half" && (!annual_start_time || !annual_end_time)) {
      setResult({ days: 0, error: "Select the half shift start and end times.", loading: false });
      return;
    }
    let current = true;
    setResult({ days: 0, loading: true });
    calculateAnnualLeave(employeeId, { employee_id: employeeId, leave_type, start_date, end_date, reason: "", remark: "", annual_period, annual_start_time, annual_end_time })
      .then(value => { if (current) setResult({ days: value.days, loading: false }); })
      .catch(error => { if (current) setResult({ days: 0, error: error.message || "Unable to calculate leave.", loading: false }); });
    return () => { current = false; };
  }, [employeeId, leave_type, start_date, end_date, annual_period, annual_start_time, annual_end_time]);
  return result;
}
