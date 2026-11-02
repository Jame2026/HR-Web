import React, { useMemo } from "react";
import type { FullEmployee } from "@/features/time-attendance/attendance/components/schedule-matrix/CellLeaveEmployeeCard";

interface AddOtherEmployeesModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: FullEmployee[];
  mainEmployeeId: string;
  selectedOthers: FullEmployee[];
  onAddEmployee: (emp: FullEmployee) => void;
  otherSearch: string;
  setOtherSearch: (val: string) => void;
}

export const AddOtherEmployeesModal: React.FC<AddOtherEmployeesModalProps> = ({
  isOpen,
  onClose,
  employees,
  mainEmployeeId,
  selectedOthers,
  onAddEmployee,
  otherSearch,
  setOtherSearch,
}) => {
  const filteredCandidates = useMemo(() => {
    const term = otherSearch.toLowerCase().trim();
    const existingIds = new Set([mainEmployeeId, ...selectedOthers.map((o) => o.id)]);

    return employees.filter((e) => {
      if (existingIds.has(e.id)) return false;
      if (!term) return true;
      const name = (
        e.display_name ||
        e.full_name ||
        `${e.last_name || ""} ${e.first_name || ""}`
      ).toLowerCase();
      const code = (e.employee_code || e.biometric_user_id || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      return name.includes(term) || code.includes(term) || dept.includes(term);
    });
  }, [employees, otherSearch, mainEmployeeId, selectedOthers]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full overflow-hidden text-xs animate-in fade-in-50 flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Add Employees to Mission
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Select peers or team members who will join this mission.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              placeholder="Search by name, employee code or department..."
              value={otherSearch}
              onChange={(e) => setOtherSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              autoFocus
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2">
          {filteredCandidates.length === 0 ? (
            <div className="py-8 text-center text-slate-400 font-medium">
              No employees available to add
            </div>
          ) : (
            filteredCandidates.map((emp) => {
              const name = (
                emp.display_name?.trim() ||
                emp.full_name?.trim() ||
                `${emp.last_name || ""} ${emp.first_name || ""}`
              ).trim();
              return (
                <div
                  key={emp.id}
                  className="p-2.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-md transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {emp.avatar_url ? (
                      <img
                        src={emp.avatar_url}
                        alt={name}
                        className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center text-xs shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs">
                        {name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 dark:text-slate-100 block truncate">
                        {name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {emp.employee_code || emp.biometric_user_id || "—"} • {emp.department || "No Dept"} • {emp.role || "Employee"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddEmployee(emp);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] hover:bg-sky-100 rounded text-xs font-semibold border border-sky-200 dark:border-sky-800 cursor-pointer transition-colors"
                  >
                    <i className="ri-add-line text-xs" />
                    <span>Add</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end bg-slate-50/50 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0284c7] hover:bg-sky-700 text-white rounded text-xs font-medium cursor-pointer shadow-2xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

