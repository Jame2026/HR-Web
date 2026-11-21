import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState } from "react";
import { toast } from "@/components/Toast";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import type { Employee, ReportEntry } from "../../types";
import { formatKhmerFullName, formatEmployeeDesignation } from "@/shared/lib/employeeName";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

interface QuickEditManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee;
  manager: ReportEntry | null;
  allEmployees: any[];
  onSuccess: () => void;
}

export const QuickEditManagerModal = memo(function QuickEditManagerModal({
  isOpen,
  onClose,
  employee,
  manager,
  allEmployees,
  onSuccess,
}: QuickEditManagerModalProps) {
  const $ui = useAppUiText();
  const { user } = useAuth();
  const { role } = usePermissions();
  const [selectedManagerId, setSelectedManagerId] = useState<string>(
    employee.reports_to || manager?.id || ""
  );
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  if (!isOpen) return null;

  const eligibleManagers = allEmployees.filter(
    (e) => e.id !== employee.id &&
      (`${e.last_name || ""} ${e.first_name || ""} ${e.role || ""} ${e.position || ""} ${formatEmployeeDesignation(e)}`.toLowerCase().includes(search.toLowerCase()))
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      const newManagerId = selectedManagerId || null;
      const chosen = allEmployees.find((e) => e.id === newManagerId);
      const managerName = chosen ? formatKhmerFullName(chosen) : null;

      const { error } = await updateEmployee(employee.id, {
          reports_to: newManagerId,
          line_manager: managerName,
        });

      if (error) throw error;


      toast(appUiText("Line Manager Updated"), appUiText("Direct manager set to {{value0}}", { value0: (managerName || "None") }), "success");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast(appUiText("Update Failed"), err.message || appUiText("Could not update line manager"), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-primary flex items-center justify-center text-lg shadow-2xs">
              <i className="ri-user-star-line" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-foreground">{$ui("Edit Line Manager")}</h3>
              <p className="text-[11px] text-muted-foreground font-medium">{$ui("Reporting line for")}{$ui(formatKhmerFullName(employee))} • <span className="font-bold text-primary">{employee.bu_full_name || employee.branches?.name || $ui("Their BU")}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="space-y-4 my-4">
          {/* Quick Search */}
          <div>
            <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Search Managers")}</label>
            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={$ui("Filter by name or role...")}
                className="w-full pl-8 pr-3 py-2 bg-muted border border-border rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Select dropdown */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Select Direct Supervisor")}</label>
              <span className="text-[10px] font-bold text-primary">
                {allEmployees.length}{$ui("in this BU")}</span>
            </div>
            <select
              value={selectedManagerId}
              onChange={(e) => setSelectedManagerId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
            >
              <option value="">{$ui("No manager (Reports directly to BU / Executive)")}</option>
              {eligibleManagers.map((e) => (
                <option key={e.id} value={e.id}>
                  {formatKhmerFullName(e)} — {formatEmployeeDesignation(e) || e.userRole || e.role || $ui("Manager")} {e.department ? $ui("({{value0}})", { value0: (e.department) }) : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-xl text-[11px] text-blue-800 flex items-start gap-2">
            <i className="ri-information-line text-sm shrink-0 mt-0.5" />
            <span>{$ui("This manager will receive and endorse")}<strong>{$ui("Step 1 Leave Requests")}</strong>{" "}{$ui("submitted by")}{" "}{$ui(formatKhmerFullName(employee))}.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {saving ? $ui("Saving...") : $ui("Save Line Manager")}
          </button>
        </div>
      </div>
    </div>
  );
});
