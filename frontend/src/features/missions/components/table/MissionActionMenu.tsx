import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { MissionRecord } from "../../types";
import { MissionStatus } from "../../constants";
import type { MissionDecision } from "./MissionDecisionDialog";

interface MissionActionMenuProps {
  mission: MissionRecord;
  isActioning: boolean;
  onView: (m: MissionRecord) => void;
  /** Opens the reason dialog for approve, reject, void or delete. */
  onDecision: (m: MissionRecord, action: MissionDecision) => void;
}

const decisionItems = [
  { action: "void", label: "Void this mission", icon: "ri-file-forbid-line" },
  { action: "approve", label: "Approve this mission", icon: "ri-checkbox-circle-line" },
  { action: "reject", label: "Reject this mission", icon: "ri-close-circle-line" },
] as const;

/**
 * Row actions, as on the Time Request list. Approve and reject are for the approvers of the waiting step
 * (the list sends a decision version only to them). Void records a rejection: for those approvers while the
 * mission is waiting, and for anyone with access once it is approved. Delete works for any status.
 */
export const MissionActionMenu: React.FC<MissionActionMenuProps> = ({ mission, isActioning, onView, onDecision }) => {
  const $ui = useAppUiText();
  const itemClass = "cursor-pointer gap-2.5 text-sm";
  const isPending = mission.status === MissionStatus.PendingApproval;
  const isClosed = mission.status === MissionStatus.Rejected || mission.status === MissionStatus.Cancelled;
  // isClosed also covers older Cancelled rows, which are shown as Rejected.
  const canDecide = isPending && mission.approval_decision_version !== undefined && !isActioning;
  const enabled: Record<Exclude<MissionDecision, "delete">, boolean> = {
    approve: canDecide,
    reject: canDecide,
    void: !isActioning && (isPending ? canDecide : !isClosed),
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={$ui("Actions")}
          aria-label={$ui("Actions")}
          onClick={(event) => event.stopPropagation()}
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="19" r="2" />
          </svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[60] min-w-56 rounded-lg bg-card shadow-lg" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuItem onSelect={() => onView(mission)} className={itemClass}>
          <i className="ri-eye-line text-base" aria-hidden="true" />{$ui("View this mission")}
        </DropdownMenuItem>
        {decisionItems.map(({ action, label, icon }) => (
          <DropdownMenuItem key={action} disabled={!enabled[action]} onSelect={() => onDecision(mission, action)} className={itemClass}>
            <i className={`${icon} text-base`} aria-hidden="true" />{$ui(label)}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {/* Any status; deleting a waiting mission also cancels its approval. */}
        <DropdownMenuItem
          disabled={isActioning}
          onSelect={() => onDecision(mission, "delete")}
          className={`${itemClass} text-rose-600 focus:bg-rose-50 focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-950/40`}
        >
          <i className="ri-delete-bin-line text-base" aria-hidden="true" />{$ui("Delete this mission")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
