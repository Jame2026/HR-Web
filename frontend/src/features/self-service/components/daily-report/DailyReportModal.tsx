import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { WorkLog } from "./DailyReportEntryRow";

interface DailyReportModalProps {
  showModal: boolean;
  setShowModal: (b: boolean) => void;
  saving: boolean;
  editingLog: WorkLog | null;
  form: { log_date: string; start_time: string; end_time: string; activity: string; notes: string };
  setForm: React.Dispatch<React.SetStateAction<{ log_date: string; start_time: string; end_time: string; activity: string; notes: string }>>;
  handleSave: () => void;
  handleDelete: () => void;
}

export function DailyReportModal({
  showModal,
  setShowModal,
  saving,
  editingLog,
  form,
  setForm,
  handleSave,
  handleDelete,
}: DailyReportModalProps) {
  const $ui = useAppUiText();
  if (!showModal) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4"
      onClick={() => !saving && setShowModal(false)}
    >
      <div className="bg-white border border-border rounded-2xl w-full max-w-md p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-bold text-foreground mb-4">
          {editingLog ? $ui("Edit Entry") : $ui("Add Work Entry")}
        </h3>

        <label className="text-[11px] font-semibold text-foreground uppercase tracking-wide">{$ui("Date")}</label>
        <input
          type="date"
          value={form.log_date}
          onChange={(e) => setForm({ ...form, log_date: e.target.value })}
          className="w-full mt-1 mb-3 px-3 py-2 border border-border bg-white text-foreground rounded-lg text-[13px] focus:outline-none focus:border-primary dark:focus:border-blue-500"
        />

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-[11px] font-semibold text-foreground uppercase tracking-wide">{$ui("Start")}</label>
            <input
              type="time"
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              className="w-full mt-1 px-3 py-2 border border-border bg-white text-foreground rounded-lg text-[13px] focus:outline-none focus:border-primary dark:focus:border-blue-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-foreground uppercase tracking-wide">{$ui("End")}</label>
            <input
              type="time"
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              className="w-full mt-1 px-3 py-2 border border-border bg-white text-foreground rounded-lg text-[13px] focus:outline-none focus:border-primary dark:focus:border-blue-500"
            />
          </div>
        </div>

        <label className="text-[11px] font-semibold text-foreground uppercase tracking-wide">{$ui("Work Activity")}</label>
        <input
          type="text"
          value={form.activity}
          onChange={(e) => setForm({ ...form, activity: e.target.value })}
          placeholder={$ui("e.g. Reviewed onboarding documents")}
          className="w-full mt-1 mb-3 px-3 py-2 border border-border bg-white text-foreground rounded-lg text-[13px] focus:outline-none focus:border-primary dark:focus:border-blue-500"
        />

        <label className="text-[11px] font-semibold text-foreground uppercase tracking-wide">{$ui("Notes")}</label>
        <textarea
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          rows={3}
          placeholder={$ui("Optional detail...")}
          className="w-full mt-1 mb-4 px-3 py-2 border border-border bg-white text-foreground rounded-lg text-[13px] focus:outline-none focus:border-primary dark:focus:border-blue-500 resize-none"
        />

        <div className="flex gap-2">
          {editingLog && (
            <button
              onClick={handleDelete}
              className="px-4 py-2.5 border border-red-200 dark:border-rose-900/60 text-red-600 dark:text-rose-400 rounded-lg text-[13px] font-semibold hover:bg-red-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <i className="ri-delete-bin-line" />
            </button>
          )}
          <button
            onClick={() => setShowModal(false)}
            disabled={saving}
            className="flex-1 border border-border text-foreground py-2.5 rounded-lg text-[13px] font-semibold hover:bg-accent cursor-pointer disabled:opacity-60"
          >{$ui("Cancel")}</button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 bg-primary dark:bg-blue-600 text-primary-foreground py-2.5 rounded-lg text-[13px] font-semibold hover:bg-[#1F336A] dark:hover:bg-blue-500 cursor-pointer disabled:opacity-60"
          >
            {saving ? $ui("Saving...") : editingLog ? $ui("Save Changes") : $ui("Add Entry")}
          </button>
        </div>
      </div>
    </div>
  );
}
