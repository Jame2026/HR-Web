import { uiText as arrayUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Employee, LeaveTypePolicy } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface LeaveBalancesTabContentProps {
  employees: Employee[];
  myEmployee: Employee | null;
  canViewAll: boolean;
  canViewOwnBranch: boolean;
  leaveTypePolicies: LeaveTypePolicy[];
  getEntitlement: (empId: string, type: string) => number | null;
  getUsedDays: (empId: string, type: string) => number;
  getPendingDays: (empId: string, type: string) => number;
  getRemaining: (empId: string, type: string) => number | null;
  onRequestLeaveForEmp: (empId: string, leaveType?: string) => void;
}

export const LeaveBalancesTabContent = memo(function LeaveBalancesTabContent({
  employees,
  myEmployee,
  canViewAll,
  canViewOwnBranch,
  leaveTypePolicies,
  getEntitlement,
  getUsedDays,
  getPendingDays,
  getRemaining,
  onRequestLeaveForEmp,
}: LeaveBalancesTabContentProps) {
  const $ui = useAppUiText();
  const [balanceSearch, setBalanceSearch] = useState("");
  const [balanceDept, setBalanceDept] = useState("all");

  const depts = Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort();

  const displayEmployees = employees.filter((e) => {
    if (balanceDept !== "all" && e.department !== balanceDept) return false;
    if (balanceSearch.trim()) {
      const q = balanceSearch.toLowerCase().trim();
      const name = getLeaveEmployeeName(e).toLowerCase();
      const firstLast = `${e.last_name || ""} ${e.first_name || ""}`.toLowerCase();
      const role = (e.role || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      if (!name.includes(q) && !firstLast.includes(q) && !role.includes(q) && !dept.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Search & Filter Bar - Compact Single Line */}
      {(canViewAll || canViewOwnBranch) && (
        <div className="bg-white rounded-xl border border-border p-2 sm:p-2.5 shadow-2xs flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
            <input
              type="text"
              value={balanceSearch}
              onChange={(e) => setBalanceSearch(e.target.value)}
              placeholder={$ui("Search balances...")}
              className="w-full pl-7 pr-6 py-1.5 bg-muted border border-border rounded-lg text-xs text-foreground placeholder-slate-400 focus:bg-white focus:outline-none focus:border-primary transition-colors"
            />
            {balanceSearch && (
              <button
                type="button"
                onClick={() => setBalanceSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>

          {depts.length > 0 && (
            <div className="relative shrink-0 max-w-[125px] sm:max-w-[170px]">
              <select
                value={balanceDept}
                onChange={(e) => setBalanceDept(e.target.value)}
                className="w-full appearance-none pl-2.5 pr-6 py-1.5 bg-muted border border-border rounded-lg text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary cursor-pointer truncate transition-colors"
              >
                <option value="all">{$ui("All Depts")}</option>
                {depts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <i className="ri-arrow-down-s-line absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
            </div>
          )}
        </div>
      )}

      {/* Employee Balances Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {displayEmployees.map((emp) => {
          const isMe = emp.id === myEmployee?.id;
          const annualEntitlement = getEntitlement(emp.id, "annual") ?? 18;
          const annualUsed = getUsedDays(emp.id, "annual");
          const annualPending = getPendingDays(emp.id, "annual");
          const annualRemaining = getRemaining(emp.id, "annual") ?? annualEntitlement;
          const usedPct = Math.min(100, Math.round((annualUsed / Math.max(1, annualEntitlement)) * 100));

          return (
            <div
              key={emp.id}
              className="bg-white rounded-3xl border border-border p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary font-extrabold text-sm flex items-center justify-center shrink-0">
                      {getLeaveEmployeeInitials(emp)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-extrabold text-sm text-foreground truncate">
                        {getLeaveEmployeeName(emp)}
                        {isMe && (
                          <span className="ml-1.5 text-[9px] font-extrabold bg-primary text-primary-foreground px-1.5 py-0.5 rounded-full uppercase">{$ui("You")}</span>
                        )}
                      </h4>
                      <p className="text-[11px] text-muted-foreground font-medium truncate">
                        {formatEmployeePosition(emp.position || emp.role, emp.employee_level) || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp.department}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => onRequestLeaveForEmp(emp.id)}
                    className="p-1.5 text-muted-foreground hover:text-primary hover:bg-accent rounded-lg transition-colors cursor-pointer"
                    title={$ui("Book Leave")}
                  >
                    <i className="ri-add-line text-base font-bold" />
                  </button>
                </div>

                {/* Annual Leave Progress Gauge */}
                <div
                  onClick={() => onRequestLeaveForEmp(emp.id, "annual")}
                  className="p-3.5 bg-muted hover:bg-primary/5 hover:border-primary/30 rounded-2xl border border-border mb-4 cursor-pointer transition-all group"
                  title={$ui("Click to request Annual Leave")}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                      <span>{$ui("Annual Leave Allowance")}</span>
                      <i className="ri-arrow-right-up-line text-xs opacity-0 group-hover:opacity-100 transition-opacity text-primary" />
                    </span>
                    <span className="font-extrabold text-primary">
                      {annualRemaining}{$ui("days left")}</span>
                  </div>

                  <div className="w-full h-2 bg-muted rounded-full overflow-hidden mb-2">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${usedPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{annualUsed}{" "}{$ui("used")}</span>
                    <span>{annualPending}{" "}{$ui("pending")}</span>
                    <span>{annualEntitlement}{" "}{$ui("total")}</span>
                  </div>
                </div>

                {/* Other Leave Allowances */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {["sick", "maternity", "paternity", "study", "bereavement"].map((t) => {
                    const cfg = LEAVE_TYPE_CONFIG[t];
                    const used = getUsedDays(emp.id, t);
                    const ent = getEntitlement(emp.id, t);
                    return (
                      <button
                        key={arrayUiText(t)}
                        type="button"
                        onClick={() => onRequestLeaveForEmp(emp.id, t)}
                        className="p-2 rounded-xl bg-muted hover:bg-primary/5 hover:border-primary/30 border border-border flex items-center justify-between transition-all cursor-pointer text-left group"
                        title={$ui("Request {{value0}}", { value0: (cfg?.label || t) })}
                      >
                        <span className="text-[11px] text-foreground group-hover:text-primary font-medium truncate flex items-center gap-1">
                          <span>{cfg?.label || t}</span>
                          <i className="ri-arrow-right-up-line text-[10px] opacity-0 group-hover:opacity-100 transition-opacity text-primary" />
                        </span>
                        <span className="text-[11px] font-bold text-foreground shrink-0 ml-1">
                          {used} {ent !== null ? $ui("/ {{value0}}", { value0: (ent) }) : $ui("days")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
