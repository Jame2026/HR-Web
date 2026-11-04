<<<<<<< HEAD
import { api } from '@/shared/lib/apiClient';
import type { BranchScheduleData, WorkingHoursFormState } from '@/features/time-attendance/attendance/tabs/working-hours/types';

type SettingRow = { key: string; value: string | null };

export async function fetchBranchSchedule(branchId: string): Promise<Partial<BranchScheduleData> | null> {
  const [branches, settings] = await Promise.all([
    api.get<any[]>('/reference/branches'),
    api.get<SettingRow[]>(`/settings/system?keys=${encodeURIComponent([
      `bu_auto_checkout_time_${branchId}`,
      `bu_auto_checkout_enabled_${branchId}`,
      `bu_four_punch_${branchId}`,
    ].join(','))}`),
  ]);
  const data = branches.find((branch) => branch.id === branchId);
  if (!data) return null;
  const settingsMap = Object.fromEntries(settings.map(({ key, value }) => [key, value ?? '']));
  return {
    ...data,
    auto_checkout_time: settingsMap[`bu_auto_checkout_time_${branchId}`] || '18:00',
    is_auto_checkout_enabled: settingsMap[`bu_auto_checkout_enabled_${branchId}`] !== undefined
      ? settingsMap[`bu_auto_checkout_enabled_${branchId}`] === 'true'
      : true,
    is_four_punch_enabled: settingsMap[`bu_four_punch_${branchId}`] !== undefined
      ? settingsMap[`bu_four_punch_${branchId}`] === 'true'
      : data.is_four_punch_enabled ?? true,
  };
}

export async function saveBranchSchedule(branchId: string, formState: WorkingHoursFormState): Promise<void> {
  await api.put(`/reference/branches/${encodeURIComponent(branchId)}/working-hours`, {
    work_start_time: formState.work_start_time,
    work_end_time: formState.work_end_time,
    break_start_time: formState.break_start_time,
    break_end_time: formState.break_end_time,
    is_four_punch_enabled: formState.is_four_punch_enabled,
    late_grace_minutes: parseInt(String(formState.late_grace_minutes), 10) || 0,
    early_leave_grace_minutes: parseInt(String(formState.early_leave_grace_minutes), 10) || 0,
    morning_check_in_start: formState.morning_check_in_start,
    morning_check_in_end: formState.morning_check_in_end,
    morning_check_out_start: formState.morning_check_out_start,
    morning_check_out_end: formState.morning_check_out_end,
    afternoon_check_in_start: formState.afternoon_check_in_start,
    afternoon_check_in_end: formState.afternoon_check_in_end,
    afternoon_check_out_start: formState.afternoon_check_out_start,
    afternoon_check_out_end: formState.afternoon_check_out_end,
    auto_checkout_time: formState.auto_checkout_time || '18:00',
=======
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
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
    is_auto_checkout_enabled: formState.is_auto_checkout_enabled ?? true,
  });
}
