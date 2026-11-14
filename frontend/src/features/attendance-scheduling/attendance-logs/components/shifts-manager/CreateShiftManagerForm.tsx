import { useId, useState, memo } from "react";
import type { ManagedShift, ShiftTimeTableRow } from "./types";
import { ShiftInfoFields } from "./ShiftInfoFields";
import { ShiftGraceFields } from "./ShiftGraceFields";
import { ShiftTimeTable } from "./ShiftTimeTable";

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
      alert("Please provide both Shift Code and Shift Name.");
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
    <div className="attendance-hub min-h-screen bg-[#F8F9FB] dark:bg-slate-950 p-4 sm:p-6 lg:p-8 font-sans space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-400 dark:text-slate-400 uppercase tracking-wider mb-1">
            <span>Workforce Operations</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span>Time &amp; Attendance</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span className="text-[#253C7D] dark:text-sky-400 font-bold">Shifts</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight">
            {isEditing ? "Edit Shift" : "Create Shift"}
          </h1>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 border border-gray-200/80 dark:border-slate-800 text-gray-700 dark:text-slate-200 text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer self-start sm:self-auto"
        >
          <i className="ri-arrow-left-line text-sm text-[#253C7D] dark:text-sky-400" />
          <span>Back</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <ShiftInfoFields id={id} code={code} setCode={setCode} color={color} setColor={setColor} name={name} setName={setName} mustCheckIn={mustCheckIn} setMustCheckIn={setMustCheckIn} mustCheckOut={mustCheckOut} setMustCheckOut={setMustCheckOut} />

        <ShiftGraceFields id={id} lateGrace={lateGrace} setLateGrace={setLateGrace} earlyGrace={earlyGrace} setEarlyGrace={setEarlyGrace} lateCountMode={lateCountMode} setLateCountMode={setLateCountMode} deductLate={deductLate} setDeductLate={setDeductLate} deductEarly={deductEarly} setDeductEarly={setDeductEarly} />

        <ShiftTimeTable timeTable={timeTable} setTimeTable={setTimeTable} onAdd={handleAddTimeTableRow} onRemove={handleRemoveTimeTableRow} />

        {/* Remark */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-gray-200/80 dark:border-slate-800 shadow-2xs space-y-2">
          <label htmlFor={`${id}-remark`} className="block text-xs font-bold text-gray-700 dark:text-slate-300">
            Remark
          </label>
          <textarea
            id={`${id}-remark`}
            rows={3}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder="Remark"
            className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-medium text-gray-800 dark:text-slate-200 focus:bg-white focus:outline-none focus:border-[#253C7D] transition-all resize-y shadow-2xs"
          />
        </div>

        {/* Bottom Actions */}
        <div className="pt-2 flex items-center gap-3 border-t border-gray-200 dark:border-slate-800">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2.5 bg-[#253C7D] hover:bg-[#1E3064] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer flex items-center gap-2 transition-all"
          >
            <i className={isSubmitting ? "ri-loader-4-line animate-spin text-sm" : "ri-save-3-line text-sm"} />
            <span>{isSubmitting ? "Saving..." : "Save Shift"}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onBack}
            className="px-4 py-2.5 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 disabled:opacity-50 text-gray-700 dark:text-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-close-line text-sm text-gray-400" />
            <span>Discard</span>
          </button>
        </div>
      </form>
    </div>
  );
});
