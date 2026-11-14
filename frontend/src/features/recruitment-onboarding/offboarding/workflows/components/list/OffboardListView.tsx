import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Offboarding } from "../../types";
import { STATUS_CONFIG } from "../../constants";
import { initials } from "../../offboardUtils";
import { formatDMY } from "@/features/employees-hr";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface OffboardListViewProps {
  offboardings: Offboarding[];
  onOpenEditModal: (o: Offboarding) => void;
  onDeleteOffboarding: (id: string, name: string) => void;
  onUpdateStatus: (id: string, status: string) => void;
}

export const OffboardListView = memo(function OffboardListView({
  offboardings,
  onOpenEditModal,
  onDeleteOffboarding,
}: OffboardListViewProps) {
  const $ui = useAppUiText();
  if (offboardings.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5">{$ui("Employee")}</th>
              <th className="px-5 py-3.5">{$ui("Branch / Dept")}</th>
              <th className="px-5 py-3.5">{$ui("Last Working Day")}</th>
              <th className="px-5 py-3.5">{$ui("Departure Reason")}</th>
              <th className="px-5 py-3.5">{$ui("Tasks")}</th>
              <th className="px-5 py-3.5">{$ui("Stage Status")}</th>
              <th className="px-5 py-3.5 text-right">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {offboardings.map((o) => {
              const emp = o.employees;
              const fullName = emp ? formatKhmerFullName(emp) : "Unknown Staff";
              const statusCfg = STATUS_CONFIG[o.status] || STATUS_CONFIG.notice_period;
              const completedTasks = (o.tasks || []).filter((t) => t.status === "completed").length;
              const totalTasks = (o.tasks || []).length;

              return (
                <tr key={o.id} className="hover:bg-accent transition-colors">
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                        {initials(emp?.first_name, emp?.last_name)}
                      </div>
                      <div>
                        <p className="font-extrabold text-foreground text-xs sm:text-[13px]">{fullName}</p>
                        <p className="text-[11px] text-muted-foreground font-medium">{emp?.role || $ui("Staff")}</p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap text-foreground font-medium">
                    {emp?.branches?.name || $ui("HQ")}{" "}{$ui("&middot;")}{" "}{emp?.department || $ui("General")}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap font-bold text-foreground">
                    {formatDMY(o.last_day)}
                  </td>

                  <td className="px-5 py-3.5 text-foreground max-w-xs truncate">
                    {o.reason}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="font-bold text-foreground bg-muted px-2 py-0.5 rounded-md">
                      {completedTasks} / {totalTasks}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}>
                      <i className={statusCfg.icon} />
                      {$ui(statusCfg.label)}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => onOpenEditModal(o)}
                        className="p-1.5 text-muted-foreground hover:text-primary hover:bg-accent rounded-lg transition-colors cursor-pointer"
                        title={$ui("Edit")}
                      >
                        <i className="ri-edit-line text-sm" />
                      </button>
                      <button
                        onClick={() => onDeleteOffboarding(o.id, fullName)}
                        className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title={$ui("Delete")}
                      >
                        <i className="ri-delete-bin-line text-sm" />
                      </button>
                    </div>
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
