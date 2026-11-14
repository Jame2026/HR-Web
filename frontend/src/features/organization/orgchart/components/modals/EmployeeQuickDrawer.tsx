import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Employee } from "../../types";
import { DEPT_COLORS } from "../../constants";

interface EmployeeQuickDrawerProps {
  selectedEmployee: Employee | null;
  canEditManager: boolean;
  onClose: () => void;
  onOpenEditManager: (emp: Employee) => void;
  getManager: (managerId: string | null) => Employee | undefined;
  getDirectReports: (id: string) => Employee[];
}

export const EmployeeQuickDrawer = memo(function EmployeeQuickDrawer({
  selectedEmployee,
  canEditManager,
  onClose,
  onOpenEditManager,
  getManager,
  getDirectReports,
}: EmployeeQuickDrawerProps) {
  const $ui = useAppUiText();
  if (!selectedEmployee) return null;

  const deptColor = DEPT_COLORS[selectedEmployee.department] || "bg-gray-400";
  const manager = getManager(selectedEmployee.reports_to);
  const reportsCount = getDirectReports(selectedEmployee.id).length;

  return (
    <div className="fixed bottom-6 right-6 bg-white rounded-2xl border border-border p-5 w-72 z-40 shadow-xl animate-in slide-in-from-bottom-5 duration-150 transition-colors">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          {selectedEmployee.avatar_url ? (
            <img
              src={selectedEmployee.avatar_url}
              alt=""
              className="w-10 h-10 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className={`w-10 h-10 rounded-full ${deptColor} flex items-center justify-center text-white font-bold shrink-0`}>
              {selectedEmployee.first_name?.[0]}
              {selectedEmployee.last_name?.[0]}
            </div>
          )}
          <div>
            <p className="text-[13px] font-bold text-foreground">
              {selectedEmployee.last_name} {selectedEmployee.first_name}
            </p>
            <p className="text-[11px] text-muted-foreground">{selectedEmployee.role}</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-6 h-6 flex items-center justify-center rounded hover:bg-accent text-muted-foreground cursor-pointer"
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex justify-between">
          <span className="text-[11px] text-muted-foreground">{$ui("Department")}</span>
          <span className="text-[11px] font-semibold text-foreground">
            {selectedEmployee.department}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[11px] text-muted-foreground">{$ui("Direct Reports")}</span>
          <span className="text-[11px] font-semibold text-primary dark:text-sky-400">
            {reportsCount}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[11px] text-muted-foreground">{$ui("Reports To")}</span>
          <span className="text-[11px] font-semibold text-foreground">
            {manager ? $ui("{{value0}} {{value1}}", { value0: (manager.last_name), value1: (manager.first_name) }) : $ui("No manager")}
          </span>
        </div>
      </div>

      <div className="flex gap-2">
        <Link
          to={`/employees/${selectedEmployee.id}`}
          className="flex-1 py-2 text-center text-[11px] font-semibold text-primary dark:text-sky-300 border border-primary/20 dark:border-sky-800/60 rounded-lg hover:bg-primary/5 dark:hover:bg-sky-950/40 transition-colors whitespace-nowrap"
        >{$ui("View Profile")}</Link>
        {canEditManager && (
          <button
            onClick={() => onOpenEditManager(selectedEmployee)}
            className="flex-1 py-2 text-[11px] font-semibold text-foreground border border-border rounded-lg hover:bg-accent transition-colors whitespace-nowrap cursor-pointer"
          >{$ui("Edit Manager")}</button>
        )}
      </div>
    </div>
  );
});
