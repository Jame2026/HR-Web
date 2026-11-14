import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useId, useState } from "react";
import type { Holiday } from "@/features/leave-holidays";
import { toast } from "@/components/Toast";

interface AddHolidayFormProps {
  year: number;
  onAddHoliday: (holiday: Omit<Holiday, "id" | "created_at">) => Promise<{ success: boolean; error?: string }>;
  onClose: () => void;
}

export function AddHolidayForm({ year, onAddHoliday, onClose }: Readonly<AddHolidayFormProps>) {
  const $ui = useAppUiText();
  const dateId = useId();
  const nameId = useId();
  const [newDate, setNewDate] = useState("");
  const [newName, setNewName] = useState("");
  const [newKhName, setNewKhName] = useState("");
  const [newIsPaid, setNewIsPaid] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newDate || !newName.trim()) {
      toast(appUiText("Error"), appUiText("Please provide date and holiday name"), "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await onAddHoliday({
        date: newDate,
        name: newName.trim(),
        local_name: newKhName.trim() || null,
        year: Number.parseInt(newDate.substring(0, 4), 10) || year,
        is_paid: newIsPaid,
      });

      if (res.success) {
        toast(appUiText("Success"), appUiText("Custom holiday added successfully"), "success");
        onClose();
        setNewDate("");
        setNewName("");
        setNewKhName("");
        setNewIsPaid(true);
      } else {
        toast(appUiText("Error"), res.error || appUiText("Failed to add holiday"), "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleCreate} className="p-4 sm:p-5 bg-purple-50/40 dark:bg-purple-950/20 border-b border-purple-100 dark:border-purple-900/40 animate-in slide-in-from-top duration-150">
      <h4 className="text-xs font-bold text-purple-900 dark:text-purple-300 mb-3 flex items-center gap-1.5">
        <i className="ri-add-circle-fill text-purple-600" />
        <span>{$ui("Add Custom Company Holiday / Compensatory Day")}</span>
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <div>
          <label htmlFor={dateId} className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Date")}<span className="text-rose-500">*</span>
          </label>
          <input
            id={dateId}
            type="date"
            required
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:border-purple-600"
          />
        </div>
        <div>
          <label htmlFor={nameId} className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Holiday Name")}<span className="text-rose-500">*</span>
          </label>
          <input
            id={nameId}
            type="text"
            required
            placeholder={$ui("e.g. Company Anniversary")}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:border-purple-600"
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 pt-1">
        <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-foreground">
          <input
            type="checkbox"
            checked={newIsPaid}
            onChange={(e) => setNewIsPaid(e.target.checked)}
            className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
          />
          <span>{$ui("Paid Holiday (100% Salary, 2.0x OT if worked)")}</span>
        </label>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl border border-border text-foreground hover:bg-accent text-xs font-bold transition-all cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
          >
            {submitting ? $ui("Saving...") : $ui("Save Holiday")}
          </button>
        </div>
      </div>
    </form>
  );
}
