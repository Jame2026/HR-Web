import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Offboarding } from "../../types";
import { OffboardingCard } from "./OffboardingCard";

interface OffboardCardsViewProps {
  offboardings: Offboarding[];
  onUpdateStatus: (id: string, status: string) => void;
  onToggleTask: (taskId: string, currentStatus: string) => void;
  onOpenAddTaskModal: (offboardingId: string) => void;
  onOpenEditModal: (o: Offboarding) => void;
  onDeleteOffboarding: (id: string, name: string) => void;
  onStartOffboarding: () => void;
}

export const OffboardCardsView = memo(function OffboardCardsView({
  offboardings,
  onUpdateStatus,
  onToggleTask,
  onOpenAddTaskModal,
  onOpenEditModal,
  onDeleteOffboarding,
  onStartOffboarding,
}: OffboardCardsViewProps) {
  const $ui = useAppUiText();
  if (offboardings.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-border p-12 text-center shadow-2xs">
        <div className="w-12 h-12 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-2xl mx-auto mb-2">
          <i className="ri-user-unfollow-line" />
        </div>
        <p className="font-extrabold text-sm text-foreground">{$ui("No Offboarding Records Found")}</p>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No employee departures match the active search query or selected stage filters.")}</p>
        <button
          onClick={onStartOffboarding}
          className="mt-4 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs hover:bg-primary transition-all cursor-pointer"
        >{$ui("+ Start Offboarding")}</button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {offboardings.map((o) => (
        <OffboardingCard
          key={o.id}
          offboarding={o}
          onUpdateStatus={onUpdateStatus}
          onToggleTask={onToggleTask}
          onOpenAddTaskModal={onOpenAddTaskModal}
          onOpenEditModal={onOpenEditModal}
          onDeleteOffboarding={onDeleteOffboarding}
        />
      ))}
    </div>
  );
});
