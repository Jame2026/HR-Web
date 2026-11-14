import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect } from "react";
import type { Branch } from "../types";
import { toast } from "@/components/Toast";
import type { WorkingHoursFormState, BranchScheduleData } from "@/features/attendance-scheduling";
import { WorkingHoursKpiCards } from "@/features/attendance-scheduling";
import { WorkingHoursSessionWindows } from "@/features/attendance-scheduling";
import { AdjustWorkingHoursModal } from "@/features/attendance-scheduling";
import { fetchBranchSchedule, saveBranchSchedule } from "../services/branchWorkingHoursService";

interface Props {
  branch: Branch;
  canManage?: boolean;
}

export function BranchWorkingHoursSection({ branch, canManage = true }: Props) {
  const $ui = useAppUiText();
  const [currentBranch, setCurrentBranch] = useState<BranchScheduleData>({
    id: branch.id,
    name: branch.name,
    work_start_time: branch.work_start_time || "08:00",
    work_end_time: branch.work_end_time || "17:00",
    break_start_time: branch.break_start_time || "12:00",
    break_end_time: branch.break_end_time || "13:00",
    is_four_punch_enabled: branch.is_four_punch_enabled ?? true,
    late_grace_minutes: branch.late_grace_minutes ?? 15,
    early_leave_grace_minutes: branch.early_leave_grace_minutes ?? 15,
    morning_check_in_start: branch.morning_check_in_start || "06:00",
    morning_check_in_end: branch.morning_check_in_end || "10:00",
    morning_check_out_start: branch.morning_check_out_start || "11:30",
    morning_check_out_end: branch.morning_check_out_end || "13:30",
    afternoon_check_in_start: branch.afternoon_check_in_start || "12:30",
    afternoon_check_in_end: branch.afternoon_check_in_end || "14:30",
    afternoon_check_out_start: branch.afternoon_check_out_start || "16:00",
    afternoon_check_out_end: branch.afternoon_check_out_end || "22:00",
    auto_checkout_time: branch.auto_checkout_time || "18:00",
    is_auto_checkout_enabled: branch.is_auto_checkout_enabled ?? true,
  });

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState<WorkingHoursFormState>({
    work_start_time: currentBranch.work_start_time?.slice(0, 5) || "08:00",
    work_end_time: currentBranch.work_end_time?.slice(0, 5) || "17:00",
    break_start_time: currentBranch.break_start_time?.slice(0, 5) || "12:00",
    break_end_time: currentBranch.break_end_time?.slice(0, 5) || "13:00",
    is_four_punch_enabled: currentBranch.is_four_punch_enabled ?? true,
    late_grace_minutes: currentBranch.late_grace_minutes ?? 15,
    early_leave_grace_minutes: currentBranch.early_leave_grace_minutes ?? 15,
    morning_check_in_start: currentBranch.morning_check_in_start?.slice(0, 5) || "06:00",
    morning_check_in_end: currentBranch.morning_check_in_end?.slice(0, 5) || "10:00",
    morning_check_out_start: currentBranch.morning_check_out_start?.slice(0, 5) || "11:30",
    morning_check_out_end: currentBranch.morning_check_out_end?.slice(0, 5) || "13:30",
    afternoon_check_in_start: currentBranch.afternoon_check_in_start?.slice(0, 5) || "12:30",
    afternoon_check_in_end: currentBranch.afternoon_check_in_end?.slice(0, 5) || "14:30",
    afternoon_check_out_start: currentBranch.afternoon_check_out_start?.slice(0, 5) || "16:00",
    afternoon_check_out_end: currentBranch.afternoon_check_out_end?.slice(0, 5) || "22:00",
    auto_checkout_time: currentBranch.auto_checkout_time?.slice(0, 5) || "18:00",
    is_auto_checkout_enabled: currentBranch.is_auto_checkout_enabled ?? true,
  });

  useEffect(() => {
    (async () => {
      const data = await fetchBranchSchedule(branch.id);
      if (data) {
        setCurrentBranch((prev) => ({ ...prev, ...data }));
        setFormState({
          work_start_time: data.work_start_time?.slice(0, 5) || "08:00",
          work_end_time: data.work_end_time?.slice(0, 5) || "17:00",
          break_start_time: data.break_start_time?.slice(0, 5) || "12:00",
          break_end_time: data.break_end_time?.slice(0, 5) || "13:00",
          is_four_punch_enabled: data.is_four_punch_enabled ?? true,
          late_grace_minutes: data.late_grace_minutes ?? 15,
          early_leave_grace_minutes: data.early_leave_grace_minutes ?? 15,
          morning_check_in_start: data.morning_check_in_start?.slice(0, 5) || "06:00",
          morning_check_in_end: data.morning_check_in_end?.slice(0, 5) || "10:00",
          morning_check_out_start: data.morning_check_out_start?.slice(0, 5) || "11:30",
          morning_check_out_end: data.morning_check_out_end?.slice(0, 5) || "13:30",
          afternoon_check_in_start: data.afternoon_check_in_start?.slice(0, 5) || "12:30",
          afternoon_check_in_end: data.afternoon_check_in_end?.slice(0, 5) || "14:30",
          afternoon_check_out_start: data.afternoon_check_out_start?.slice(0, 5) || "16:00",
          afternoon_check_out_end: data.afternoon_check_out_end?.slice(0, 5) || "22:00",
          auto_checkout_time: data.auto_checkout_time?.slice(0, 5) || "18:00",
          is_auto_checkout_enabled: data.is_auto_checkout_enabled ?? true,
        });
      }
    })();
  }, [branch.id]);

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveBranchSchedule(currentBranch.id, formState);
      setCurrentBranch((prev) => ({ ...prev, ...formState }));
      toast(appUiText("Working hours & policy updated for {{value0}}", { value0: (currentBranch.name) }), "success");
      setIsEditModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to update working hours"), "error");
    } finally {
      setSaving(false);
    }
  };

  const isFourPunchCurrent = Boolean(currentBranch.is_four_punch_enabled ?? true);

  return (
    <div className="space-y-4">
      {/* Top BU Header Bar */}
      <div className="bg-white rounded-xl border border-border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-foreground">{$ui("Standard Working Hours —")}{currentBranch.name}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                isFourPunchCurrent
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
                  : "bg-primary/10 dark:bg-sky-950/50 text-primary dark:text-sky-300 border-primary/20 dark:border-sky-800/60"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isFourPunchCurrent ? "bg-emerald-500" : "bg-primary dark:bg-sky-400"}`} />
              {isFourPunchCurrent ? $ui("4 Punches / Day (Multi-Session)") : $ui("2 Punches / Day (Standard)")}
            </span>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-medium rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
          >
            <i className="ri-edit-line text-xs" />
            <span>{$ui("Edit Policy")}</span>
          </button>
        )}
      </div>

      <WorkingHoursKpiCards branch={currentBranch} />
      <WorkingHoursSessionWindows branch={currentBranch} />

      <AdjustWorkingHoursModal
        isOpen={isEditModalOpen}
        branch={currentBranch}
        formState={formState}
        setFormState={setFormState}
        saving={saving}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveSchedule}
      />
    </div>
  );
}
