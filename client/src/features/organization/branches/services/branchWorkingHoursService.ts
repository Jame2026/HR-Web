import { api } from "@/shared/lib/apiClient";
import { organizationMutation } from "./organizationApi";
import type { BranchScheduleData, WorkingHoursFormState } from "@/features/time-attendance/attendance/tabs/working-hours/types";

export async function fetchBranchSchedule(branchId: string): Promise<Partial<BranchScheduleData> | null> {
  return api.get<Partial<BranchScheduleData>>(`/organization/branches/${branchId}/schedule`, { signal: AbortSignal.timeout(20000) });
}

export async function saveBranchSchedule(branchId: string, formState: WorkingHoursFormState): Promise<void> {
  await organizationMutation("put", `/organization/branches/${branchId}/schedule`, {
    ...Object.fromEntries([
      "work_start_time", "work_end_time", "break_start_time", "break_end_time",
      "morning_check_in_start", "morning_check_in_end", "morning_check_out_start", "morning_check_out_end",
      "afternoon_check_in_start", "afternoon_check_in_end", "afternoon_check_out_start", "afternoon_check_out_end",
    ].map((key) => [key, formState[key as keyof WorkingHoursFormState] || null])),
    is_four_punch_enabled: formState.is_four_punch_enabled,
    late_grace_minutes: Number(formState.late_grace_minutes),
    early_leave_grace_minutes: Number(formState.early_leave_grace_minutes),
    auto_checkout_time: formState.auto_checkout_time || "18:00",
    is_auto_checkout_enabled: formState.is_auto_checkout_enabled ?? true,
  });
}
