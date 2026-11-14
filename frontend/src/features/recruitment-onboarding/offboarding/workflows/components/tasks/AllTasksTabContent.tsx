import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EnrichedOffboardingTask } from "../../types";
import { TASK_TYPE_COLORS } from "../../constants";

interface AllTasksTabContentProps {
  tasks: EnrichedOffboardingTask[];
  onToggleTask: (taskId: string, currentStatus: string) => void;
}

export const AllTasksTabContent = memo(function AllTasksTabContent({
  tasks,
  onToggleTask,
}: AllTasksTabContentProps) {
  const $ui = useAppUiText();
  if (tasks.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-border p-12 text-center shadow-2xs">
        <div className="w-12 h-12 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-2xl mx-auto mb-2">
          <i className="ri-task-line" />
        </div>
        <p className="font-extrabold text-sm text-foreground">{$ui("No Exit Tasks Found")}</p>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No departure checklist tasks match the active filters or search criteria.")}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5 w-10">{$ui("Status")}</th>
              <th className="px-5 py-3.5">{$ui("Task Description")}</th>
              <th className="px-5 py-3.5">{$ui("Department Type")}</th>
              <th className="px-5 py-3.5">{$ui("Assigned To")}</th>
              <th className="px-5 py-3.5">{$ui("Departing Staff")}</th>
              <th className="px-5 py-3.5">{$ui("Target Due Date")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tasks.map((task) => {
              const isDone = task.status === "completed";
              const typeColor = TASK_TYPE_COLORS[task.type] || TASK_TYPE_COLORS.IT;
              const isOverdue =
                !isDone &&
                task.due_date &&
                new Date(task.due_date + "T00:00:00") < new Date();

              return (
                <tr
                  key={task.id}
                  onClick={() => onToggleTask(task.id, task.status)}
                  className={`hover:bg-accent transition-colors cursor-pointer ${
                    isDone ? "bg-muted opacity-75" : ""
                  }`}
                >
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => {}}
                      className="rounded text-primary cursor-pointer"
                    />
                  </td>

                  <td className="px-5 py-3.5 font-bold text-foreground">
                    <span className={isDone ? "line-through text-muted-foreground font-normal" : ""}>
                      {task.title}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg border ${typeColor.bg} ${typeColor.text} ${typeColor.border}`}>
                      <i className={typeColor.icon} />
                      {task.type}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap text-foreground font-medium">
                    {task.assignee}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <p className="font-extrabold text-foreground text-xs">{task.employeeName}</p>
                    <p className="text-[10px] text-muted-foreground">{task.employeeDept}</p>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {task.due_date ? (
                      <span
                        className={`font-bold ${
                          isOverdue ? "text-rose-600 font-black" : "text-foreground"
                        }`}
                      >
                        {new Date(task.due_date).toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric", year: "numeric" })}
                        {isOverdue && $ui("(Overdue)")}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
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
