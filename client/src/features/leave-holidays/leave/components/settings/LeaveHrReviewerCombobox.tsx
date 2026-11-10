import React from "react";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";

interface Props {
  search: string;
  setSearch: (s: string) => void;
  selectedHrIds: string[];
  onToggle: (empId: string) => void;
  onClear: () => void;
  onClose: () => void;
  filteredHr: any[];
  filteredOther: any[];
}

export const LeaveHrReviewerCombobox: React.FC<Props> = ({
  search,
  setSearch,
  selectedHrIds,
  onToggle,
  onClear,
  onClose,
  filteredHr,
  filteredOther,
}) => {
  const isAuto = selectedHrIds.length === 0;

  const renderEmpRow = (emp: any) => {
    const isSelected = selectedHrIds.includes(emp.id);
    return (
      <div
        key={emp.id}
        onClick={() => onToggle(emp.id)}
        className={`p-1.5 rounded-lg cursor-pointer flex items-center justify-between gap-2 transition-colors ${
          isSelected
            ? "bg-blue-50 dark:bg-blue-950/60 text-[#0284c7] font-semibold"
            : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-full overflow-hidden border border-slate-200 shrink-0">
            {emp.avatar_url ? (
              <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-700">
                {getLeaveEmployeeInitials(emp)}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold">{getLeaveEmployeeName(emp)}</div>
            <div className="text-[10px] text-slate-400 truncate">{emp.position || emp.role || "Staff"}</div>
          </div>
        </div>
        <i
          className={`text-base shrink-0 ${
            isSelected ? "ri-checkbox-circle-fill text-[#0284c7]" : "ri-checkbox-blank-circle-line text-slate-300 dark:text-slate-600"
          }`}
        />
      </div>
    );
  };

  return (
    <div className="absolute z-50 right-0 mt-1 w-full sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2 animate-in fade-in-50 duration-100">
      <div className="relative mb-2 flex items-center gap-1.5">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
          <input
            type="text"
            autoFocus
            placeholder="Search staff, position, dept..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0284c7]"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
        >
          Done
        </button>
      </div>

      <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
        <div
          onClick={onClear}
          className={`p-2 rounded-lg cursor-pointer flex items-center justify-between transition-colors ${
            isAuto
              ? "bg-blue-50 dark:bg-blue-950/60 text-[#0284c7] font-bold"
              : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
          }`}
        >
          <span>Auto (Default by Department)</span>
          {isAuto && <i className="ri-checkbox-circle-fill text-[#0284c7] text-base" />}
        </div>

        {filteredHr.length > 0 && (
          <div className="pt-1.5">
            <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">HR Staff</div>
            {filteredHr.map(renderEmpRow)}
          </div>
        )}

        {filteredOther.length > 0 && (
          <div className="pt-1.5">
            <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Other Staff</div>
            {filteredOther.map(renderEmpRow)}
          </div>
        )}

        {filteredHr.length === 0 && filteredOther.length === 0 && (
          <div className="p-3 text-center text-slate-400 text-xs">No employees found matching &quot;{search}&quot;</div>
        )}
      </div>
    </div>
  );
};
