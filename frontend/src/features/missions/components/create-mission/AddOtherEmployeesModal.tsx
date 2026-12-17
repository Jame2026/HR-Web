import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { FullEmployee } from "@/features/attendance-scheduling";
import { formatEmployeeDesignation } from "@/shared/lib/employeeName";
import {
  ALL_BUSINESS_UNITS, MISSION_EMPLOYEE_LIMIT, businessUnitOptions, employeeBusinessUnit, inBusinessUnit, remainingTeamSlots,
} from "../../utils/missionTeamPicker";

interface AddOtherEmployeesModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: FullEmployee[];
  mainEmployeeId: string;
  selectedOthers: FullEmployee[];
  onAddEmployee: (emp: FullEmployee) => void;
  /** Adds several employees at once (Select all). */
  onAddEmployees: (emps: FullEmployee[]) => void;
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
  onAddEmployees,
  otherSearch,
  setOtherSearch,
}) => {
  const $ui = useAppUiText();
  const [businessUnit, setBusinessUnit] = useState(ALL_BUSINESS_UNITS);
  const businessUnits = useMemo(() => businessUnitOptions(employees), [employees]);
  const slots = remainingTeamSlots(selectedOthers.length);
  const filteredCandidates = useMemo(() => {
    const term = otherSearch.toLowerCase().trim();
    const existingIds = new Set([mainEmployeeId, ...selectedOthers.map((o) => o.id)]);

    return employees.filter((e) => {
      if (existingIds.has(e.id)) return false;
      if (!inBusinessUnit(e, businessUnit)) return false;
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
  }, [employees, otherSearch, mainEmployeeId, selectedOthers, businessUnit]);

  if (!isOpen) return null;

  // Rendered into <body> so the backdrop covers the whole screen, sidebar and header included,
  // instead of staying inside the create panel's stacking context.
  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-border max-w-lg w-full overflow-hidden text-xs animate-in fade-in-50 flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">{$ui("Add Employees to Mission")}</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Select peers or team members who will join this mission.")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="p-4 border-b border-border">
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              placeholder={$ui("Search by name, employee code or department...")}
              value={otherSearch}
              onChange={(e) => setOtherSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-muted border border-border rounded-md text-xs text-foreground focus:outline-none focus:border-sky-500"
              autoFocus
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="mission-team-bu">{$ui("Business Unit")}</label>
            <select
              id="mission-team-bu"
              value={businessUnit}
              onChange={(e) => setBusinessUnit(e.target.value)}
              className="min-w-0 flex-1 px-3 py-1.5 bg-muted border border-border rounded-md text-xs text-foreground focus:outline-none focus:border-sky-500"
            >
              <option value={ALL_BUSINESS_UNITS}>{$ui("All BU")}</option>
              {businessUnits.map((bu) => <option key={bu} value={bu}>{bu}</option>)}
            </select>
            <button
              type="button"
              disabled={filteredCandidates.length === 0 || slots === 0}
              onClick={() => onAddEmployees(filteredCandidates.slice(0, slots))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded text-xs font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <i className="ri-checkbox-multiple-line text-xs" />
              <span>{$ui("Select all")} ({Math.min(filteredCandidates.length, slots)})</span>
            </button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {slots === 0
              ? $ui("A mission can include at most {{value0}} employees.", { value0: MISSION_EMPLOYEE_LIMIT })
              : filteredCandidates.length > slots
                ? $ui("Only the first {{value0}} will be added: a mission can include at most {{value1}} employees.", { value0: slots, value1: MISSION_EMPLOYEE_LIMIT })
                : $ui("{{value0}} of {{value1}} employees selected.", { value0: selectedOthers.length + 1, value1: MISSION_EMPLOYEE_LIMIT })}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-border p-2">
          {filteredCandidates.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground font-medium">{$ui("No employees available to add")}</div>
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
                  className="p-2.5 flex items-center justify-between hover:bg-accent rounded-md transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {emp.avatar_url ? (
                      <img
                        src={emp.avatar_url}
                        alt={name}
                        className="w-8 h-8 rounded-full object-cover shrink-0 border border-border shadow-2xs"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-muted text-foreground font-bold flex items-center justify-center text-xs shrink-0 border border-border shadow-2xs">
                        {$ui(name.slice(0, 2).toUpperCase())}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="font-bold text-foreground block truncate">
                        {name}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {emp.employee_code || emp.biometric_user_id || "—"} • {employeeBusinessUnit(emp) || $ui("No BU")} • {emp.department || $ui("No Dept")} • {formatEmployeeDesignation(emp, $ui("Employee"))}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={slots === 0}
                    onClick={() => {
                      onAddEmployee(emp);
                    }}
                    className="disabled:cursor-not-allowed disabled:opacity-50 inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] hover:bg-sky-100 rounded text-xs font-semibold border border-sky-200 dark:border-sky-800 cursor-pointer transition-colors"
                  >
                    <i className="ri-add-line text-xs" />
                    <span>{$ui("Add")}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t border-border flex items-center justify-end bg-muted">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0284c7] hover:bg-sky-700 text-white rounded text-xs font-medium cursor-pointer shadow-2xs"
          >{$ui("Done")}</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

