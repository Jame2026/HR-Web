import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { getDescendantIds } from "../../orgChartUtils";

interface EditManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedEmployee: Employee | null;
  employees: Employee[];
  newManagerId: string;
  setNewManagerId: (id: string) => void;
  saving: boolean;
  onSave: () => Promise<void>;
}

export const EditManagerModal = memo(function EditManagerModal({
  isOpen,
  onClose,
  selectedEmployee,
  employees,
  newManagerId,
  setNewManagerId,
  saving,
  onSave,
}: EditManagerModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !selectedEmployee) return null;

  const descendantIds = getDescendantIds(selectedEmployee.id, employees);
  const eligibleManagers = employees.filter(
    (e) => e.id !== selectedEmployee.id && !descendantIds.has(e.id)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4 bg-black/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl border border-transparent dark:border-slate-800 animate-in zoom-in-95 duration-150 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-[15px] font-bold text-foreground mb-1">{$ui("Edit Reporting Relationship")}</h3>
        <p className="text-[12px] text-muted-foreground mb-5">{$ui("Set who")}{" "}
          <span className="font-semibold text-foreground">
            {selectedEmployee.last_name} {selectedEmployee.first_name}
          </span>{" "}{$ui("reports to")}</p>

        <div className="mb-5">
          <label className="text-[12px] font-semibold text-foreground mb-1.5 block">{$ui("Reports To")}</label>
          <select
            value={newManagerId}
            onChange={(e) => setNewManagerId(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-border rounded-xl text-[13px] text-foreground focus:outline-none focus:border-primary dark:focus:border-blue-500 cursor-pointer"
          >
            <option value="none" className="dark:bg-slate-800">{$ui("— No manager (Top level)")}</option>
            {eligibleManagers.map((e) => (
              <option key={e.id} value={e.id} className="dark:bg-slate-800">
                {e.last_name} {e.first_name} — {e.role}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 border border-border text-foreground text-[13px] font-semibold rounded-xl hover:bg-accent transition-colors whitespace-nowrap cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            onClick={onSave}
            disabled={saving}
            className="flex-1 py-2.5 bg-primary dark:bg-blue-600 text-primary-foreground text-[13px] font-semibold rounded-xl hover:bg-[#1F336A] dark:hover:bg-blue-700 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {saving ? $ui("Saving...") : $ui("Save Changes")}
          </button>
        </div>
      </div>
    </div>
  );
});
