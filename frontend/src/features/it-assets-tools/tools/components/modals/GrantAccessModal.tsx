import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Tool, Employee } from "../../types";
import { initials } from "../../toolsUtils";

interface GrantAccessModalProps {
  open: boolean;
  tool: Tool | null;
  employees: Employee[];
  departments: string[];
  assignEmployeeIds: string[];
  setAssignEmployeeIds: React.Dispatch<React.SetStateAction<string[]>>;
  assignSearch: string;
  setAssignSearch: (s: string) => void;
  assignDeptFilter: string;
  setAssignDeptFilter: (d: string) => void;
  saving: boolean;
  onGrant: () => void;
  onClose: () => void;
}

export const GrantAccessModal = memo(function GrantAccessModal({
  open,
  tool,
  employees,
  departments,
  assignEmployeeIds,
  setAssignEmployeeIds,
  assignSearch,
  setAssignSearch,
  assignDeptFilter,
  setAssignDeptFilter,
  saving,
  onGrant,
  onClose,
}: GrantAccessModalProps) {
  const $ui = useAppUiText();
  if (!open || !tool) return null;

  const filteredEmployees = employees.filter((e) => {
    if (assignDeptFilter !== "All" && e.department !== assignDeptFilter) return false;
    if (assignSearch.trim()) {
      const q = assignSearch.toLowerCase().trim();
      const name = `${e.last_name} ${e.first_name}`.toLowerCase();
      const role = (e.role || "").toLowerCase();
      return name.includes(q) || role.includes(q);
    }
    return true;
  });

  const toggleEmployee = (id: string) => {
    setAssignEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    setAssignEmployeeIds(filteredEmployees.map((e) => e.id));
  };

  const clearAll = () => {
    setAssignEmployeeIds([]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-100"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h3 className="text-base font-bold text-foreground">{$ui("Grant Tool Permissions")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Provisioning access for:")}<span className="font-semibold text-foreground">{tool.name}</span>
            </p>
          </div>
          <button
            onClick={() => !saving && onClose()}
            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
              placeholder={$ui("Search staff...")}
              className="w-full pl-8 pr-3 py-1.5 bg-muted border border-border rounded-xl text-xs focus:outline-none focus:border-primary"
            />
          </div>

          <select
            value={assignDeptFilter}
            onChange={(e) => setAssignDeptFilter(e.target.value)}
            className="px-3 py-1.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
          >
            {departments.map((d) => (
              <option key={d} value={d}>
                {d === "All" ? $ui("All Depts") : d}
              </option>
            ))}
          </select>
        </div>

        {/* Quick batch selectors */}
        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <span>{$ui("Selected:")}<strong className="text-foreground">{assignEmployeeIds.length}</strong>{$ui("staff")}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >{$ui("Select All (")}{filteredEmployees.length})
            </button>
            <span>{$ui("&middot;")}</span>
            <button
              type="button"
              onClick={clearAll}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >{$ui("Clear")}</button>
          </div>
        </div>

        {/* Employee checkboxes list */}
        <div className="flex-1 overflow-y-auto border border-border rounded-xl divide-y divide-gray-50 max-h-60 p-1">
          {filteredEmployees.map((emp) => {
            const isSelected = assignEmployeeIds.includes(emp.id);
            const empName = `${emp.last_name} ${emp.first_name}`;

            return (
              <div
                key={emp.id}
                onClick={() => toggleEmployee(emp.id)}
                className={`p-2.5 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  isSelected ? "bg-blue-50/50" : "hover:bg-accent"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {emp.avatar_url ? (
                    <img
                      src={emp.avatar_url}
                      alt={empName}
                      className="w-7 h-7 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">
                      {initials(emp.first_name, emp.last_name)}
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-semibold text-foreground">{empName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {emp.department || $ui("General")}{" "}{$ui("&middot;")}{" "}{emp.role || $ui("Staff")}
                    </p>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => {}}
                  className="w-4 h-4 rounded text-primary focus:ring-primary pointer-events-none"
                />
              </div>
            );
          })}
        </div>

        {/* Modal actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground hover:bg-accent disabled:opacity-50 cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={onGrant}
            disabled={saving || assignEmployeeIds.length === 0}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-primary-foreground bg-primary hover:bg-[#1F336A] disabled:opacity-50 transition-all cursor-pointer flex items-center gap-1.5"
          >
            {saving && <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />}{$ui("Grant Permissions (")}{assignEmployeeIds.length})
          </button>
        </div>
      </div>
    </div>
  );
});
