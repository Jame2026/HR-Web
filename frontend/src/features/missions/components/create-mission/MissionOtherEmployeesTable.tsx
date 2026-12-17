import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useMemo, useState, memo } from "react";
import { getAttendanceEmployeeName, type FullEmployee } from "@/features/attendance-scheduling";
import {
  ALL_BUSINESS_UNITS, MISSION_EMPLOYEE_LIMIT, businessUnitOptions, employeeBusinessUnit, inBusinessUnit, remainingTeamSlots,
} from "../../utils/missionTeamPicker";

interface MissionOtherEmployeesTableProps {
  allEmployees: FullEmployee[];
  mainEmployeeId: string;
  selectedOthers: FullEmployee[];
  onAddEmployee: (emp: FullEmployee) => void;
  /** Adds several employees at once (Select all). */
  onAddEmployees: (emps: FullEmployee[]) => void;
  onRemoveEmployee: (empId: string) => void;
}

export const MissionOtherEmployeesTable = memo(function MissionOtherEmployeesTable({
  allEmployees,
  mainEmployeeId,
  selectedOthers,
  onAddEmployee,
  onAddEmployees,
  onRemoveEmployee,
}: MissionOtherEmployeesTableProps) {
  const $ui = useAppUiText();
  const [isAdding, setIsAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [businessUnit, setBusinessUnit] = useState(ALL_BUSINESS_UNITS);
  const businessUnits = useMemo(() => businessUnitOptions(allEmployees), [allEmployees]);
  const slots = remainingTeamSlots(selectedOthers.length);

  const availableEmployees = allEmployees.filter(
    (e) => e.id !== mainEmployeeId && !selectedOthers.some((s) => s.id === e.id) && inBusinessUnit(e, businessUnit)
  );

  const filteredEmployees = availableEmployees.filter((e) => {
    const term = search.toLowerCase();
    const displayName = getAttendanceEmployeeName(e).toLowerCase();
    const rawName = `${e.last_name || ""} ${e.first_name || ""}`.toLowerCase();
    const code = (e.employee_code || e.biometric_user_id || "").toLowerCase();
    return displayName.includes(term) || rawName.includes(term) || code.includes(term);
  });

  return (
    <div className="space-y-3 pt-4 border-t border-border">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("OTHER EMPLOYEE ON MISSION")}</h3>
        <button
          type="button"
          onClick={() => setIsAdding((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-md text-xs font-semibold cursor-pointer transition-colors shadow-2xs"
        >
          <i className="ri-add-circle-line text-sm" />
          <span>{$ui("Add Employees")}</span>
        </button>
      </div>

      {isAdding && (
        <div className="p-3 bg-sky-50/60 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900 rounded-lg space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={$ui("Search employee by name or code...")}
                className="w-full pl-7 pr-3 py-1.5 bg-white border border-border rounded text-xs focus:outline-none focus:border-sky-500"
              />
            </div>
            <button
              type="button"
              onClick={() => { setIsAdding(false); setSearch(""); }}
              className="px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >{$ui("Cancel")}</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="mission-team-table-bu">{$ui("Business Unit")}</label>
            <select
              id="mission-team-table-bu"
              value={businessUnit}
              onChange={(e) => setBusinessUnit(e.target.value)}
              className="min-w-0 flex-1 px-2.5 py-1.5 bg-white border border-border rounded text-xs focus:outline-none focus:border-sky-500"
            >
              <option value={ALL_BUSINESS_UNITS}>{$ui("All BU")}</option>
              {businessUnits.map((bu) => <option key={bu} value={bu}>{bu}</option>)}
            </select>
            <button
              type="button"
              disabled={filteredEmployees.length === 0 || slots === 0}
              onClick={() => { onAddEmployees(filteredEmployees.slice(0, slots)); setSearch(""); }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded text-xs font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <i className="ri-checkbox-multiple-line text-xs" />
              <span>{$ui("Select all")} ({Math.min(filteredEmployees.length, slots)})</span>
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {slots === 0
              ? $ui("A mission can include at most {{value0}} employees.", { value0: MISSION_EMPLOYEE_LIMIT })
              : filteredEmployees.length > slots
                ? $ui("Only the first {{value0}} will be added: a mission can include at most {{value1}} employees.", { value0: slots, value1: MISSION_EMPLOYEE_LIMIT })
                : $ui("{{value0}} of {{value1}} employees selected.", { value0: selectedOthers.length + 1, value1: MISSION_EMPLOYEE_LIMIT })}
          </p>
          <div className="max-h-40 overflow-y-auto divide-y divide-border border border-border rounded bg-white">
            {filteredEmployees.length === 0 ? (
              <div className="p-3 text-center text-xs text-muted-foreground">{$ui("No employees found.")}</div>
            ) : (
              filteredEmployees.slice(0, 8).map((emp) => (
                <div
                  key={emp.id}
                  onClick={() => {
                    if (slots === 0) return;
                    onAddEmployee(emp);
                    setSearch("");
                  }}
                  className="flex items-center justify-between p-2 text-xs hover:bg-sky-50/80 dark:hover:bg-slate-700/60 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">
                      {$ui(getAttendanceEmployeeName(emp))}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      ({emp.employee_code || emp.biometric_user_id || "—"})
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground font-medium">{[employeeBusinessUnit(emp), emp.department].filter(Boolean).join(" · ") || "—"}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="border border-border rounded-md overflow-hidden text-xs">
        <table className="w-full text-left border-collapse">
          <thead className="bg-white text-foreground font-semibold border-b border-border">
            <tr>
              <th className="py-2.5 px-3 w-12 text-center">{$ui("No.")}</th>
              <th className="py-2.5 px-3">{$ui("Employee Code")}</th>
              <th className="py-2.5 px-3">{$ui("Employee Name")}</th>
              <th className="py-2.5 px-3">{$ui("Division")}</th>
              <th className="py-2.5 px-3">{$ui("Department")}</th>
              <th className="py-2.5 px-3">{$ui("Position")}</th>
              <th className="py-2.5 px-3 w-10 text-center"></th>
            </tr>
          </thead>
          <tbody>
            {selectedOthers.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="py-3 px-4 text-center bg-muted text-muted-foreground font-medium select-none"
                >{$ui("Empty Allotment")}</td>
              </tr>
            ) : (
              selectedOthers.map((emp, idx) => (
                <tr
                  key={emp.id}
                  className="border-b border-border hover:bg-accent transition-colors"
                >
                  <td className="py-2.5 px-3 text-center text-muted-foreground font-semibold">{idx + 1}</td>
                  <td className="py-2.5 px-3 font-mono font-medium text-foreground">
                    {emp.employee_code || emp.biometric_user_id || "—"}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-foreground">
                    {$ui(getAttendanceEmployeeName(emp))}
                  </td>
                  <td className="py-2.5 px-3 text-foreground">
                    {emp.division || "—"}
                  </td>
                  <td className="py-2.5 px-3 text-foreground">
                    {emp.department || "—"}
                  </td>
                  <td className="py-2.5 px-3 text-foreground">
                    {emp.role || "—"}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => onRemoveEmployee(emp.id)}
                      className="text-muted-foreground hover:text-rose-500 cursor-pointer transition-colors"
                      title={$ui("Remove employee")}
                    >
                      <i className="ri-close-line text-sm" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
});
