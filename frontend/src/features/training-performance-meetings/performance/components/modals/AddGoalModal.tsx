import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { GoalForm, Employee } from "../../types";
import { EmployeeSearchSelect } from "@/features/employees-hr";

interface AddGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  form: GoalForm;
  setForm: React.Dispatch<React.SetStateAction<GoalForm>>;
  employees: Employee[];
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export const AddGoalModal = memo(function AddGoalModal({
  isOpen,
  onClose,
  form,
  setForm,
  employees,
  submitting,
  onSubmit,
}: AddGoalModalProps) {
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-[15px] font-bold text-foreground">{$ui("Add Performance Goal")}</h2>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-accent cursor-pointer"
          >
            <i className="ri-close-line text-muted-foreground text-sm" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Employee *")}</label>
            <EmployeeSearchSelect
              employees={employees}
              value={form.employee_id}
              onChange={(id) => setForm({ ...form, employee_id: id })}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Goal Title *")}</label>
            <input
              required
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={$ui("e.g., Complete AWS Certification")}
              className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Description")}</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              placeholder={$ui("Goal details...")}
              className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Target Date")}</label>
              <input
                type="date"
                value={form.target_date}
                onChange={(e) => setForm({ ...form, target_date: e.target.value })}
                className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Initial Progress (")}{form.progress}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={form.progress}
                onChange={(e) => setForm({ ...form, progress: parseInt(e.target.value) })}
                className="w-full mt-2 accent-primary cursor-pointer"
              />
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-border text-foreground text-[13px] font-medium rounded-lg hover:bg-accent cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 bg-primary text-primary-foreground text-[13px] font-semibold rounded-lg hover:bg-[#1F336A] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? $ui("Adding...") : $ui("Add Goal")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
