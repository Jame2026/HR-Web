import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Offboarding } from "../../types";
import { OffboardingProgressStepper } from "./OffboardingProgressStepper";
import { OffboardingTaskList } from "./OffboardingTaskList";
import { initials, formatRelativeDays } from "../../offboardUtils";
import { formatDMY } from "@/features/employees-hr";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface OffboardingCardProps {
  offboarding: Offboarding;
  onUpdateStatus: (id: string, status: string) => void;
  onToggleTask: (taskId: string, currentStatus: string) => void;
  onOpenAddTaskModal: (offboardingId: string) => void;
  onOpenEditModal: (o: Offboarding) => void;
  onDeleteOffboarding: (id: string, name: string) => void;
}

export const OffboardingCard = memo(function OffboardingCard({
  offboarding,
  onUpdateStatus,
  onToggleTask,
  onOpenAddTaskModal,
  onOpenEditModal,
  onDeleteOffboarding,
}: OffboardingCardProps) {
  const $ui = useAppUiText();
  const emp = offboarding.employees;
  const fullName = emp ? formatKhmerFullName(emp) : "Unknown Staff";

  return (
    <div
      id={`offboarding-${offboarding.id}`}
      tabIndex={-1}
      className="bg-white rounded-3xl border border-border p-5 sm:p-6 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between focus:ring-2 focus:ring-primary outline-none"
    >
      <div>
        {/* Header: Employee Profile & Status Pill */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary font-extrabold text-sm flex items-center justify-center shrink-0">
              {$ui(initials(emp?.first_name, emp?.last_name))}
            </div>
            <div className="min-w-0">
              <h4 className="font-extrabold text-sm sm:text-base text-foreground truncate">{fullName}</h4>
              <p className="text-[11px] text-muted-foreground font-medium truncate">
                {emp?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp?.department || $ui("General")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onOpenEditModal(offboarding)}
              className="p-1.5 text-muted-foreground hover:text-primary hover:bg-accent rounded-lg transition-colors cursor-pointer"
              title={$ui("Edit Offboarding")}
            >
              <i className="ri-edit-line text-sm" />
            </button>
            <button
              onClick={() => onDeleteOffboarding(offboarding.id, fullName)}
              className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              title={$ui("Delete Record")}
            >
              <i className="ri-delete-bin-line text-sm" />
            </button>
          </div>
        </div>

        {/* Departure Meta Details */}
        <div className="p-3 bg-muted rounded-2xl border border-border mb-3.5 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-medium">{$ui("Last Working Day:")}</span>
            <span className="font-extrabold text-foreground">
              {$ui(formatDMY(offboarding.last_day))}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-medium">{$ui("Timeline:")}</span>
            <span className="font-bold text-amber-700">{$ui(formatRelativeDays(offboarding.last_day))}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-medium">{$ui("Departure Reason:")}</span>
            <span className="font-bold text-foreground truncate max-w-[170px]">{offboarding.reason}</span>
          </div>
        </div>

        {/* Lifecycle Stepper */}
        <OffboardingProgressStepper
          currentStatus={offboarding.status}
          onUpdateStatus={(s) => onUpdateStatus(offboarding.id, s)}
        />

        {/* Tasks List */}
        <OffboardingTaskList
          tasks={offboarding.tasks || []}
          onToggleTask={onToggleTask}
          onOpenAddTaskModal={() => onOpenAddTaskModal(offboarding.id)}
        />
      </div>
    </div>
  );
});
