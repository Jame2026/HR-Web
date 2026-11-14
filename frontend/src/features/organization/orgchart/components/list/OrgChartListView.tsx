import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Employee } from "../../types";
import { DEPT_COLORS } from "../../constants";

interface OrgChartListViewProps {
  employees: Employee[];
  canEditManager: boolean;
  onOpenEditManager: (emp: Employee) => void;
  getManager: (managerId: string | null) => Employee | undefined;
  getDirectReports: (id: string) => Employee[];
}

export const OrgChartListView = memo(function OrgChartListView({
  employees,
  canEditManager,
  onOpenEditManager,
  getManager,
  getDirectReports,
}: OrgChartListViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="border border-border rounded-xl overflow-hidden shadow-2xs dark:bg-slate-900 transition-colors">
      <div className="overflow-x-auto">
        <table className="w-full text-left min-w-[700px]">
        <thead>
          <tr className="bg-muted">
            <th className="px-5 py-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Employee")}</th>
            <th className="px-5 py-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Department")}</th>
            <th className="px-5 py-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Reports To")}</th>
            <th className="px-5 py-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Direct Reports")}</th>
            <th className="px-5 py-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Status")}</th>
            <th className="px-5 py-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Actions")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
          {employees.map((emp) => {
            const manager = getManager(emp.reports_to);
            const reports = getDirectReports(emp.id);
            const deptColor = DEPT_COLORS[emp.department] || "bg-gray-400";

            return (
              <tr key={emp.id} className="hover:bg-accent transition-colors">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    {emp.avatar_url ? (
                      <img src={emp.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className={`w-8 h-8 rounded-full ${deptColor} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                        {emp.last_name?.[0]}{emp.first_name?.[0]}
                      </div>
                    )}
                    <div>
                      <Link to={`/employees/${emp.id}`} className="text-[13px] font-semibold text-foreground hover:text-primary dark:hover:text-sky-400 transition-colors">
                        {emp.last_name} {emp.first_name}
                      </Link>
                      <p className="text-[11px] text-muted-foreground">{emp.role}</p>
                    </div>
                  </div>
                </td>

                <td className="px-5 py-3">
                  <span className={`text-[10px] font-semibold px-2 py-1 rounded-full text-white ${deptColor}`}>
                    {emp.department}
                  </span>
                </td>

                <td className="px-5 py-3 text-[13px] text-foreground">
                  {manager ? (
                    <Link to={`/employees/${manager.id}`} className="hover:text-primary dark:hover:text-sky-400 transition-colors">
                      {manager.last_name} {manager.first_name}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">{$ui("— Top level")}</span>
                  )}
                </td>

                <td className="px-5 py-3 text-[13px] text-foreground">
                  {reports.length > 0 ? (
                    <span className="text-primary dark:text-sky-400 font-semibold">
                      {reports.length}{" "}{$ui("person")}{reports.length > 1 ? "s" : ""}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{$ui("None")}</span>
                  )}
                </td>

                <td className="px-5 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${emp.status === "active" ? "bg-green-500" : "bg-amber-500"}`} />
                    <span className="text-[12px] text-foreground capitalize">{emp.status}</span>
                  </div>
                </td>

                <td className="px-5 py-3">
                  {canEditManager ? (
                    <button
                      onClick={() => onOpenEditManager(emp)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-primary dark:text-sky-300 border border-primary/20 dark:border-sky-800/60 rounded-lg hover:bg-primary/5 dark:hover:bg-sky-950/40 transition-colors whitespace-nowrap cursor-pointer"
                    >{$ui("Edit Manager")}</button>
                  ) : (
                    <span className="text-[11px] text-gray-300 dark:text-foreground">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
});
