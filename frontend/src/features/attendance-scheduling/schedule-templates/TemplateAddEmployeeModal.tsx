import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo, useCallback, memo } from "react";
import type { Employee } from "../attendance-logs/types";
import { useBranchScope } from "@/context/BranchContext";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  assignedIds: string[];
  onConfirm: (selectedIds: string[]) => void;
  siteName: string;
}

export const TemplateAddEmployeeModal = memo(function TemplateAddEmployeeModal({
  isOpen,
  onClose,
  employees,
  assignedIds,
  onConfirm,
  siteName,
}: Props) {
  const $ui = useAppUiText();
  const { visibleBranches } = useBranchScope();
  const [modalSearch, setModalSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [branchFilter, setBranchFilter] = useState("all");

  const getBUName = useCallback((emp: Employee) => {
    if (emp.default_work_location_id) {
      const site = visibleBranches.find((b) => b.is_site && (b.id === `site:${emp.default_work_location_id}` || b.id === emp.default_work_location_id));
      if (site?.name) return `${site.name} (Site)`;
    }
    if (emp.branches?.name) return emp.branches.name;
    if (emp.branch_id) {
      const b = visibleBranches.find((br) => !br.is_site && br.id === emp.branch_id);
      if (b?.name) return b.name;
    }
    return siteName && siteName !== "All" ? siteName : "";
  }, [visibleBranches, siteName]);

  const filtered = useMemo(() => {
    const q = modalSearch.toLowerCase();
    return employees.filter((emp) => {
      const name = formatKhmerFullName(emp).toLowerCase();
      const code = (emp.employee_code || emp.biometric_user_id || "").toLowerCase();
      const dept = (emp.department || "").toLowerCase();
      const matchSearch = !q || name.includes(q) || code.includes(q) || dept.includes(q);
      const buName = getBUName(emp);
      const matchBranch = branchFilter === "all" || buName.toLowerCase().includes(branchFilter.toLowerCase());
      return matchSearch && matchBranch;
    });
  }, [employees, modalSearch, branchFilter, getBUName]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirm(selectedIds);
    setSelectedIds([]);
    setModalSearch("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full border border-border shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="font-bold text-foreground text-sm">{$ui("Add Employees to Schedule")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Select staff members from the active Business Unit to assign.")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="p-3 border-b border-border flex items-center gap-2">
          <input
            type="text"
            placeholder={$ui("Search by name, department, or code...")}
            value={modalSearch}
            onChange={(e) => setModalSearch(e.target.value)}
            autoFocus
            className="flex-1 px-3 py-2 text-xs bg-muted border border-border rounded-xl focus:bg-white focus:outline-none focus:border-primary text-foreground"
          />
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-2.5 py-2 text-xs bg-muted border border-border rounded-xl text-foreground focus:outline-none"
          >
            <option value="all">{$ui("All BUs & Sites")}</option>
            {visibleBranches.map((b) => (
              <option key={b.id} value={b.name}>
                {b.is_site ? $ui("↳ {{value0}} (Site)", { value0: (b.name) }) : b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-2 divide-y divide-gray-50 dark:divide-slate-800">
          {filtered.map((emp) => {
            const isAssigned = assignedIds.includes(emp.id);
            const isSelected = selectedIds.includes(emp.id);
            const empBU = getBUName(emp);

            return (
              <div
                key={emp.id}
                onClick={() => {
                  if (isAssigned) return;
                  setSelectedIds((p) => p.includes(emp.id) ? p.filter((id) => id !== emp.id) : [...p, emp.id]);
                }}
                className={`p-2.5 rounded-xl flex items-center justify-between cursor-pointer text-xs transition-colors ${
                  isAssigned ? "opacity-50 cursor-not-allowed bg-muted"
                  : isSelected ? "bg-indigo-50 dark:bg-indigo-950/60 text-primary font-bold"
                  : "hover:bg-accent text-foreground"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={isAssigned || isSelected}
                    disabled={isAssigned}
                    onChange={() => {}}
                    className="rounded border-input text-primary cursor-pointer"
                  />
                  <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
                    {emp.avatar_url ? (
                      <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span>{(emp.display_name || emp.full_name || emp.first_name || "E")[0].toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <div className="font-bold">
                      {formatKhmerFullName(emp)}
                      {emp.employee_code && <span className="ml-1.5 text-[10px] font-mono text-muted-foreground">({emp.employee_code})</span>}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {formatEmployeePosition(emp.position || emp.role, emp.employee_level) || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp.department || $ui("General")}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {empBU && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-muted text-foreground border border-border">
                      {empBU}
                    </span>
                  )}
                  {isAssigned && <span className="text-[10px] text-muted-foreground font-bold">{$ui("Already Added")}</span>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 bg-muted border-t border-border flex items-center justify-between">
          <span className="text-xs text-muted-foreground font-bold">
            {selectedIds.length}{$ui("employee(s) selected")}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white border border-border rounded-xl text-xs font-bold text-foreground cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedIds.length === 0}
              className="px-4 py-1.5 bg-primary hover:bg-primary text-primary-foreground rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
            >{$ui("Add Selected")}</button>
          </div>
        </div>
      </div>
    </div>
  );
});
