import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo, useEffect, memo } from "react";
import type { SubmitEvent } from "react";
import type { ScheduleTemplate, ScheduleTemplateDayAssignment } from "./types";
import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";
import { useShiftsManager } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/useShiftsManager";
import { useBranchScope } from "@/context/BranchContext";
import type { Employee } from "../attendance-logs/types";
import { TemplateInfoCard } from "./TemplateInfoCard";
import { TemplateEmployeeTable } from "./TemplateEmployeeTable";
import { TemplateAddEmployeeModal } from "./TemplateAddEmployeeModal";
import {
  calculateScheduleTemplateTotals,
  resolveScheduleTemplateTotals,
} from "./scheduleTemplateTotals";
import { toast } from "@/components/Toast";

interface Props {
  initialData?: ScheduleTemplate | null;
  employees: Employee[];
  shifts?: ManagedShift[];
  onBack: () => void;
  /** May be async: the roster is saved first and a conflicting one is rejected. */
  onSave: (template: ScheduleTemplate) => void | Promise<void>;
  /** Every template, so the picker can show who already belongs to another one. */
  templates?: ScheduleTemplate[];
}

const DEFAULT_DAYS: ScheduleTemplateDayAssignment = {
  mon: "", tue: "", wed: "", thu: "", fri: "", sat: "", sun: "",
};

export const CreateScheduleTemplateForm = memo(function CreateScheduleTemplateForm({
  initialData,
  employees,
  shifts: externalShifts,
  onBack,
  onSave,
  templates = [],
}: Props) {
  const $ui = useAppUiText();
  const { effectiveBranchName, effectiveBranchId } = useBranchScope();
  const shiftsHook = useShiftsManager();
  const availableShifts = useMemo(() => (
    externalShifts && externalShifts.length > 0 ? externalShifts : shiftsHook.shifts
  ), [externalShifts, shiftsHook.shifts]);

  const isEditing = Boolean(initialData);
  const [title, setTitle] = useState(initialData?.title || "");
  const [siteId, setSiteId] = useState(initialData?.site_id || effectiveBranchId || "");
  const [siteName, setSiteName] = useState(initialData?.site_name || effectiveBranchName || "All");
  const [effectiveFrom, setEffectiveFrom] = useState(
    initialData?.effective_from || new Date().toISOString().slice(0, 10),
  );
  const [effectiveTo, setEffectiveTo] = useState(initialData?.effective_to || "");
  const [days, setDays] = useState<ScheduleTemplateDayAssignment>(initialData?.days || DEFAULT_DAYS);
  const initialTotals = initialData
    ? resolveScheduleTemplateTotals(initialData)
    : calculateScheduleTemplateTotals(DEFAULT_DAYS);
  const [dayOffWeekend, setDayOffWeekend] = useState<number | "">(initialTotals.dayOffWeekend);
  const [workingDays, setWorkingDays] = useState<number | "">(initialTotals.workingDays);
  const [totalsAreManual, setTotalsAreManual] = useState(
    initialData?.day_off_weekend !== undefined || initialData?.working_days !== undefined
  );
  const [remark, setRemark] = useState(initialData?.remark || "");
  const [assignedIds, setAssignedIds] = useState<string[]>(initialData?.assigned_employee_ids || []);
  const [selectedInTable, setSelectedInTable] = useState<string[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const calculatedTotals = useMemo(() => calculateScheduleTemplateTotals(days), [days]);

  useEffect(() => {
    if (totalsAreManual) return;
    setDayOffWeekend(calculatedTotals.dayOffWeekend);
    setWorkingDays(calculatedTotals.workingDays);
  }, [calculatedTotals, totalsAreManual]);

  const handleCopyMonToWeekdays = () => {
    if (days.mon) setDays((p) => ({ ...p, tue: p.mon, wed: p.mon, thu: p.mon, fri: p.mon }));
  };

  const assignedEmployees = useMemo(() => employees.filter((e) => assignedIds.includes(e.id)), [employees, assignedIds]);

  const allDepts = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => { if (e.department) set.add(e.department); });
    return Array.from(set);
  }, [employees]);

  const handleRemoveSelected = () => {
    if (selectedInTable.length === 0) return;
    setAssignedIds((prev) => prev.filter((id) => !selectedInTable.includes(id)));
    setSelectedInTable([]);
  };

  const handleRemoveSingle = (empId: string) => {
    setAssignedIds((prev) => prev.filter((id) => id !== empId));
    setSelectedInTable((prev) => prev.filter((id) => id !== empId));
  };

  const handleResetTotals = () => {
    setTotalsAreManual(false);
    setDayOffWeekend(calculatedTotals.dayOffWeekend);
    setWorkingDays(calculatedTotals.workingDays);
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    if (!title.trim()) {
      toast.warning(appUiText("Please enter a title for this schedule template."));
      return;
    }
    if (dayOffWeekend === "" || workingDays === "" || dayOffWeekend < 0 || workingDays < 0) {
      toast.warning(appUiText("Please enter valid Day Off/Weekend and Working Days totals."));
      return;
    }
    if (effectiveFrom && effectiveTo && effectiveTo < effectiveFrom) {
      toast.warning(appUiText("Effective To date must be on or after Effective From date."));
      return;
    }
    setSaveMenuOpen(false);
    setSaving(true);
    try {
      await onSave({
        id: initialData?.id || `st-${Date.now()}`,
        title: title.trim(),
        site_id: siteId || undefined,
        site_name: siteName,
        effective_from: effectiveFrom || undefined,
        effective_to: effectiveTo || null,
        days: { mon: days.mon || "OFF", tue: days.tue || "OFF", wed: days.wed || "OFF", thu: days.thu || "OFF", fri: days.fri || "OFF", sat: days.sat || "OFF", sun: days.sun || "OFF" },
        day_off_weekend: dayOffWeekend,
        working_days: workingDays,
        total_employee: assignedIds.length,
        assigned_employee_ids: assignedIds,
        remark: remark.trim(),
        status: initialData?.status || "Active",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="attendance-hub min-h-screen bg-[#F8F9FB] dark:bg-slate-950 p-3 sm:p-4 lg:p-5 font-sans space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
            <span>{$ui("Workforce Operations")}</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span>{$ui("Time & Attendance")}</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span className="text-primary dark:text-sky-400 font-bold">{$ui("Schedule Templates")}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            {isEditing ? $ui("Edit Schedule Template") : $ui("Create Schedule Templates")}
          </h1>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-accent border border-border text-foreground text-xs font-bold rounded-xl shadow-2xs cursor-pointer"
        >
          <i className="ri-arrow-left-line text-sm text-primary dark:text-sky-400" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <TemplateInfoCard
          title={title}
          setTitle={setTitle}
          siteName={siteName}
          setSiteName={setSiteName}
          setSiteId={setSiteId}
          effectiveFrom={effectiveFrom}
          setEffectiveFrom={setEffectiveFrom}
          effectiveTo={effectiveTo}
          setEffectiveTo={setEffectiveTo}
          days={days}
          setDays={setDays}
          dayOffWeekend={dayOffWeekend}
          setDayOffWeekend={(value) => {
            setTotalsAreManual(true);
            setDayOffWeekend(value);
          }}
          workingDays={workingDays}
          setWorkingDays={(value) => {
            setTotalsAreManual(true);
            setWorkingDays(value);
          }}
          onResetTotals={handleResetTotals}
          remark={remark}
          setRemark={setRemark}
          availableShifts={availableShifts}
          onCopyMonToWeekdays={handleCopyMonToWeekdays}
          onSetWeekendOff={() => setDays((p) => ({ ...p, sat: "OFF", sun: "OFF" }))}
        />

        <TemplateEmployeeTable
          assignedEmployees={assignedEmployees}
          selectedInTable={selectedInTable}
          setSelectedInTable={setSelectedInTable}
          onRemoveSelected={handleRemoveSelected}
          onRemoveSingle={handleRemoveSingle}
          onOpenAddModal={() => setIsAddModalOpen(true)}
          allDepts={allDepts}
          siteName={siteName}
        />

        <div className="pt-2 flex items-center justify-between gap-3 border-t border-border">
          <div className="flex items-center gap-2.5">
            <div className="relative inline-flex shadow-xs rounded-xl overflow-hidden">
              <button
                type="submit"
                className="px-4 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <i className="ri-save-3-line text-sm" />
                <span>{$ui("Save Template")}</span>
              </button>
              <button
                type="button"
                onClick={() => setSaveMenuOpen((p) => !p)}
                className="px-2.5 py-2.5 bg-primary text-primary-foreground text-xs border-l border-white/20 cursor-pointer flex items-center"
              >
                <i className="ri-arrow-down-s-line text-xs" />
              </button>
              {saveMenuOpen && (
                <div className="absolute left-0 bottom-full mb-1.5 w-44 bg-white border border-border rounded-xl shadow-xl py-1 z-30 text-xs">
                  <button
                    type="submit"
                    onClick={() => setSaveMenuOpen(false)}
                    className="w-full text-left px-3.5 py-2 hover:bg-accent text-foreground cursor-pointer flex items-center gap-2 font-medium"
                  >
                    <i className="ri-check-line text-primary dark:text-sky-400" />{$ui("Save & Close")}</button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-xl cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-close-line text-sm text-muted-foreground" />
              <span>{$ui("Discard")}</span>
            </button>
          </div>
        </div>
      </form>

      <TemplateAddEmployeeModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        employees={employees}
        assignedIds={assignedIds}
        onConfirm={(ids) => setAssignedIds((p) => Array.from(new Set([...p, ...ids])))}
        siteName={siteName}
        templates={templates}
        currentTemplateId={initialData?.id}
      />
    </div>
  );
});
