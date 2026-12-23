import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useId, useState, memo } from "react";
import type { ManagedShift, ShiftTimeTableRow } from "./types";
import { ShiftInfoFields } from "./ShiftInfoFields";
import { ShiftGraceFields } from "./ShiftGraceFields";
import { ShiftTimeTable } from "./ShiftTimeTable";
import { toast } from "@/components/Toast";

interface CreateShiftManagerFormProps {
  initialData?: ManagedShift | null;
  onBack: () => void;
  onSave: (shift: ManagedShift) => Promise<void>;
}

export const CreateShiftManagerForm = memo(function CreateShiftManagerForm({
  initialData,
  onBack,
  onSave,
}: CreateShiftManagerFormProps) {
  const $ui = useAppUiText();
  const isEditing = Boolean(initialData);
  const id = useId();

  const [code, setCode] = useState(initialData?.code || "");
  const [color, setColor] = useState(initialData?.color || "#2563EB");
  const [name, setName] = useState(initialData?.name || "");
  const [mustCheckIn, setMustCheckIn] = useState(initialData?.must_mark_check_in ?? true);
  const [mustCheckOut, setMustCheckOut] = useState(initialData?.must_mark_check_out ?? true);
  const [lateGrace, setLateGrace] = useState<number>(initialData?.late_grace_minutes ?? 15);
  const [earlyGrace, setEarlyGrace] = useState<number>(initialData?.early_leave_grace_minutes ?? 0);
  const [lateCountMode, setLateCountMode] = useState<"from_start" | "after_grace">(
    initialData?.late_count_mode || "from_start"
  );
  const [deductLate, setDeductLate] = useState<boolean>(
    initialData?.deduct_late_from_hours ?? false
  );
  const [deductEarly, setDeductEarly] = useState<boolean>(
    initialData?.deduct_early_from_hours ?? false
  );

  // Time table rows
  const [timeTable, setTimeTable] = useState<ShiftTimeTableRow[]>(
    initialData?.time_table || [
      { id: "1", time_in: "09:00", time_out: "18:00", break_minutes: 60, total_work_hours: 8 },
    ]
  );

  const [remark, setRemark] = useState(initialData?.remark || "");

  // Helpers to add rows
  const handleAddTimeTableRow = () => {
    setTimeTable((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        time_in: "09:00",
        time_out: "18:00",
        break_minutes: 0,
        total_work_hours: 8,
      },
    ]);
  };

  const handleRemoveTimeTableRow = (id: string) => {
    setTimeTable((prev) => prev.filter((r) => r.id !== id));
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      toast.warning(appUiText("Please provide both Shift Code and Shift Name."));
      return;
    }

    const calculatedTotalHours = timeTable.reduce((acc, row) => acc + (row.total_work_hours || 0), 0);

    const shiftData: ManagedShift = {
      id: initialData?.id || `shift-${Date.now()}`,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      color,
      time_display: timeTable.map((t) => `${t.time_in} - ${t.time_out}`).join(" / ") || "Flexible",
      total_work_hours: calculatedTotalHours || 8,
      must_mark_check_in: mustCheckIn,
      must_mark_check_out: mustCheckOut,
      late_grace_minutes: Number(lateGrace) || 0,
      early_leave_grace_minutes: Number(earlyGrace) || 0,
      late_count_mode: lateCountMode,
      deduct_late_from_hours: deductLate,
      deduct_early_from_hours: deductEarly,
      time_table: timeTable,
      remark: remark.trim(),
    };

    setIsSubmitting(true);
    try {
      await onSave(shiftData);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="attendance-hub min-h-screen bg-[#F8F9FB] dark:bg-slate-950 p-3 sm:p-4 lg:p-5 font-sans space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
            <span>{$ui("Workforce Operations")}</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span>{$ui("Time & Attendance")}</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span className="text-primary dark:text-sky-400 font-bold">{$ui("Shifts")}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            {isEditing ? $ui("Edit Shift") : $ui("Create Shift")}
          </h1>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-accent border border-border text-foreground text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer self-start sm:self-auto"
        >
          <i className="ri-arrow-left-line text-sm text-primary dark:text-sky-400" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <ShiftInfoFields id={id} code={code} setCode={setCode} color={color} setColor={setColor} name={name} setName={setName} mustCheckIn={mustCheckIn} setMustCheckIn={setMustCheckIn} mustCheckOut={mustCheckOut} setMustCheckOut={setMustCheckOut} />

        <ShiftGraceFields id={id} lateGrace={lateGrace} setLateGrace={setLateGrace} earlyGrace={earlyGrace} setEarlyGrace={setEarlyGrace} lateCountMode={lateCountMode} setLateCountMode={setLateCountMode} deductLate={deductLate} setDeductLate={setDeductLate} deductEarly={deductEarly} setDeductEarly={setDeductEarly} />

        <ShiftTimeTable timeTable={timeTable} setTimeTable={setTimeTable} onAdd={handleAddTimeTableRow} onRemove={handleRemoveTimeTableRow} />

        {/* Remark */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-2">
          <label htmlFor={`${id}-remark`} className="block text-xs font-bold text-foreground">{$ui("Remark")}</label>
          <textarea
            id={`${id}-remark`}
            rows={3}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder={$ui("Remark")}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary transition-all resize-y shadow-2xs"
          />
        </div>

        {/* Bottom Actions */}
        <div className="pt-2 flex items-center gap-3 border-t border-border">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2.5 bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground text-xs font-bold rounded-xl shadow-xs cursor-pointer flex items-center gap-2 transition-all"
          >
            <i className={isSubmitting ? "ri-loader-4-line animate-spin text-sm" : "ri-save-3-line text-sm"} />
            <span>{isSubmitting ? $ui("Saving...") : $ui("Save Shift")}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onBack}
            className="px-4 py-2.5 bg-muted hover:bg-accent disabled:opacity-50 text-foreground text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-close-line text-sm text-muted-foreground" />
            <span>{$ui("Discard")}</span>
          </button>
        </div>
      </form>
    </div>
  );
});
