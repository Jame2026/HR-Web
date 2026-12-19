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
import type { MissionDecision } from "./MissionDecisionDialog";
import { missionsForAction } from "../../utils/missionActions";

interface MissionActionMenuProps {
  missions: MissionRecord[];
  isActioning: boolean;
  onView?: (m: MissionRecord) => void;
  onDecision: (missions: MissionRecord[], action: MissionDecision) => void;
  hideApproval?: boolean;
}

const decisionItems = [
  { action: "void", label: "Void this mission", icon: "ri-file-forbid-line" },
  { action: "approve", label: "Approve this mission", icon: "ri-checkbox-circle-line" },
  { action: "reject", label: "Reject this mission", icon: "ri-close-circle-line" },
] as const;

export const MissionActionMenu: React.FC<MissionActionMenuProps> = ({ missions, isActioning, onView, onDecision, hideApproval = false }) => {
  const $ui = useAppUiText();
  const itemClass = "cursor-pointer gap-2.5 text-sm";
  const mission = missions[0];
  const enabled: Record<Exclude<MissionDecision, "delete">, boolean> = {
    approve: !isActioning && missionsForAction(missions, "approve").length > 0,
    reject: !isActioning && missionsForAction(missions, "reject").length > 0,
    void: !isActioning && missionsForAction(missions, "void").length > 0,
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={$ui("Actions")}
          aria-label={$ui("Actions")}
          onClick={(event) => event.stopPropagation()}
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="19" r="2" />
          </svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[60] min-w-56 rounded-lg bg-card shadow-lg" onClick={(event) => event.stopPropagation()}>
        {onView && (
          <DropdownMenuItem onSelect={() => onView(mission)} className={itemClass}>
            <i className="ri-eye-line text-base" aria-hidden="true" />{$ui("View this mission")}
          </DropdownMenuItem>
        )}
        {decisionItems.filter(({ action }) => !hideApproval || (action !== "approve" && action !== "reject")).map(({ action, label, icon }) => (
          <DropdownMenuItem key={action} disabled={!enabled[action]} onSelect={() => onDecision(missions, action)} className={itemClass}>
            <i className={`${icon} text-base`} aria-hidden="true" />{$ui(label)}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isActioning || !missions.every(m => m.can_manage_mission)}
          onSelect={() => onDecision(missions, "delete")}
          className={`${itemClass} text-rose-600 focus:bg-rose-50 focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-950/40`}
        >
          <i className="ri-delete-bin-line text-base" aria-hidden="true" />{$ui("Delete this mission")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
