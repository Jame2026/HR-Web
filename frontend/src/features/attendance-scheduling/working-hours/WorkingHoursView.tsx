import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, memo } from "react";
import type { BranchScheduleData, WorkingHoursFormState } from "./types";
import { WorkingHoursKpiCards } from "./WorkingHoursKpiCards";
import { WorkingHoursSessionWindows } from "./WorkingHoursSessionWindows";
import { AdjustWorkingHoursModal } from "./AdjustWorkingHoursModal";
import { fetchBranchSchedule, saveBranchSchedule } from "@/features/organization";
import { toast } from "@/components/Toast";

interface Props {
  branches?: Array<{ id: string; name: string }>;
  defaultBranchId?: string;
  canManage?: boolean;
  onNavigateToShifts?: () => void;
}

export const WorkingHoursView = memo(function WorkingHoursView({
  branches = [],
  defaultBranchId,
  canManage = true,
  onNavigateToShifts,
}: Props) {
  const $ui = useAppUiText();
  const initialBranchId = defaultBranchId || branches[0]?.id || "";
  const [selectedBranchId, setSelectedBranchId] = useState<string>(initialBranchId);

  useEffect(() => {
    if (!selectedBranchId && (defaultBranchId || branches[0]?.id)) {
      setSelectedBranchId(defaultBranchId || branches[0]?.id || "");
    }
  }, [defaultBranchId, branches, selectedBranchId]);

  const activeBranchName = branches.find((b) => b.id === selectedBranchId)?.name || "Main Office";

  const [currentBranch, setCurrentBranch] = useState<BranchScheduleData>({
    id: selectedBranchId,
    name: activeBranchName,
    work_start_time: "08:00",
    work_end_time: "17:00",
    break_start_time: "12:00",
    break_end_time: "13:00",
    is_four_punch_enabled: false,
    late_grace_minutes: 15,
    early_leave_grace_minutes: 15,
    morning_check_in_start: "06:00",
    morning_check_in_end: "10:00",
    morning_check_out_start: "11:30",
    morning_check_out_end: "13:30",
    afternoon_check_in_start: "12:30",
    afternoon_check_in_end: "14:30",
    afternoon_check_out_start: "16:00",
    afternoon_check_out_end: "22:00",
    auto_checkout_time: "18:00",
    is_auto_checkout_enabled: true,
  });

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState<WorkingHoursFormState>({
    work_start_time: "08:00",
    work_end_time: "17:00",
    break_start_time: "12:00",
    break_end_time: "13:00",
    is_four_punch_enabled: false,
    late_grace_minutes: 15,
    early_leave_grace_minutes: 15,
    morning_check_in_start: "06:00",
    morning_check_in_end: "10:00",
    morning_check_out_start: "11:30",
    morning_check_out_end: "13:30",
    afternoon_check_in_start: "12:30",
    afternoon_check_in_end: "14:30",
    afternoon_check_out_start: "16:00",
    afternoon_check_out_end: "22:00",
    auto_checkout_time: "18:00",
    is_auto_checkout_enabled: true,
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedBranchId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const data = await fetchBranchSchedule(selectedBranchId);
        if (cancelled || !data) return;
        setCurrentBranch((prev) => ({ ...prev, ...data, name: activeBranchName }));
        setFormState({
          work_start_time: data.work_start_time?.slice(0, 5) || "08:00",
          work_end_time: data.work_end_time?.slice(0, 5) || "17:00",
          break_start_time: data.break_start_time?.slice(0, 5) || "12:00",
          break_end_time: data.break_end_time?.slice(0, 5) || "13:00",
          is_four_punch_enabled: data.is_four_punch_enabled ?? false,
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
      } catch (error) {
        console.error("Failed to load branch working hours:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedBranchId, activeBranchName]);

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveBranchSchedule(currentBranch.id, formState);
      setCurrentBranch((prev) => ({ ...prev, ...formState }));
      toast(appUiText("Working hours updated for {{value0}}", { value0: (currentBranch.name) }), "success");
      setIsEditModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to update working hours"), "error");
    } finally {
      setSaving(false);
    }
  };

  const isFourPunchCurrent = Boolean(currentBranch.is_four_punch_enabled ?? false);

  return (
    <div className="space-y-4 font-sans">
      {/* Top Banner / Switcher */}
      <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary/10 dark:bg-sky-950/60 text-primary dark:text-sky-400 flex items-center justify-center shrink-0">
            <i className="ri-time-zone-line text-lg font-bold" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold text-foreground tracking-tight">{$ui("Working Hours Policy")}</h2>
              {branches.length > 1 ? (
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="px-2.5 py-1 text-xs font-bold rounded-lg bg-muted border border-border text-foreground focus:outline-none"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-bold text-muted-foreground">
                  — {activeBranchName}
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  isFourPunchCurrent
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
                    : "bg-primary/10 dark:bg-sky-950/50 text-primary dark:text-sky-300 border-primary/20 dark:border-sky-800/60"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isFourPunchCurrent ? "bg-emerald-500" : "bg-primary dark:bg-sky-400"}`} />
                {isFourPunchCurrent ? $ui("4 Punches") : $ui("2 Punches")}
              </span>

              {loading ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                  <i className="ri-loader-4-line animate-spin text-[10px]" />{$ui("Syncing DB...")}</span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-muted text-foreground border border-border">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />{$ui("Live DB")}</span>
              )}
            </div>
            <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">{$ui("Late hours count dynamically against employee Shifts · Branch is standard fallback")}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {onNavigateToShifts && (
            <button
              type="button"
              onClick={onNavigateToShifts}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              <i className="ri-time-line text-xs text-primary dark:text-sky-400" />
              <span>{$ui("Manage Shifts")}</span>
            </button>
          )}

          {canManage && (
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <i className="ri-edit-line text-xs" />
              <span>{$ui("Edit Policy")}</span>
            </button>
          )}
        </div>
      </div>

      <div className={`space-y-4 transition-opacity duration-200 ${loading ? "opacity-60 pointer-events-none" : "opacity-100"}`}>
        <WorkingHoursKpiCards branch={currentBranch} />
        <WorkingHoursSessionWindows branch={currentBranch} />
      </div>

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
});
