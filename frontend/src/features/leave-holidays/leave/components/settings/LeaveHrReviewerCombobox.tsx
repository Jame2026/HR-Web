import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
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
            : "hover:bg-accent text-foreground"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-full overflow-hidden border border-border shrink-0">
            {emp.avatar_url ? (
              <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-muted flex items-center justify-center text-[9px] font-bold text-foreground">
                {$ui(getLeaveEmployeeInitials(emp))}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold">{$ui(getLeaveEmployeeName(emp))}</div>
            <div className="text-[10px] text-muted-foreground truncate">{emp.position || emp.role || $ui("Staff")}</div>
          </div>
        </div>
        <i
          className={`text-base shrink-0 ${
            isSelected ? "ri-checkbox-circle-fill text-[#0284c7]" : "ri-checkbox-blank-circle-line text-slate-300 dark:text-foreground"
          }`}
        />
      </div>
    );
  };

  return (
    <div className="absolute z-50 right-0 mt-1 w-full sm:w-80 bg-white border border-border rounded-xl shadow-xl p-2 animate-in fade-in-50 duration-100">
      <div className="relative mb-2 flex items-center gap-1.5">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            autoFocus
            placeholder={$ui("Search staff, position, dept...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-2.5 py-1 bg-muted border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-[#0284c7]"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2 py-1 text-xs font-semibold text-foreground hover:bg-accent rounded-lg transition-colors"
        >{$ui("Done")}</button>
      </div>

      <div className="max-h-56 overflow-y-auto divide-y divide-border text-xs">
        <div
          onClick={onClear}
          className={`p-2 rounded-lg cursor-pointer flex items-center justify-between transition-colors ${
            isAuto
              ? "bg-blue-50 dark:bg-blue-950/60 text-[#0284c7] font-bold"
              : "hover:bg-accent text-foreground"
          }`}
        >
          <span>{$ui("Auto (Default by Department)")}</span>
          {isAuto && <i className="ri-checkbox-circle-fill text-[#0284c7] text-base" />}
        </div>

        {filteredHr.length > 0 && (
          <div className="pt-1.5">
            <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("HR Staff")}</div>
            {$ui(filteredHr.map(renderEmpRow))}
          </div>
        )}

        {filteredOther.length > 0 && (
          <div className="pt-1.5">
            <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Other Staff")}</div>
            {$ui(filteredOther.map(renderEmpRow))}
          </div>
        )}

        {filteredHr.length === 0 && filteredOther.length === 0 && (
          <div className="p-3 text-center text-muted-foreground text-xs">{$ui("No employees found matching \"")}{search}&quot;</div>
        )}
      </div>
    </div>
  );
};
