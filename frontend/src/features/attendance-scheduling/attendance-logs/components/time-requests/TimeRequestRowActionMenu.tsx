import { RequestActionMenu } from "../RequestActionMenu";
import { memo } from "react";
import type { TimeRequest } from "../../types";
import type { TimeRequestDecision } from "./TimeRequestDecisionDialog";

interface Props {
  request: TimeRequest;
  canApprove: boolean;
  isActioning: boolean;
  onDecision: (request: TimeRequest, action: TimeRequestDecision) => void;
  onViewDetails?: (request: TimeRequest) => void;
  /** Set only for users allowed to delete; opens the delete confirmation. */
  onDelete?: (request: TimeRequest) => void;
}

export const TimeRequestRowActionMenu = memo(function TimeRequestRowActionMenu({ request, canApprove, isActioning, onDecision, onViewDetails, onDelete }: Readonly<Props>) {
  const canDecide = request.status === "pending" && canApprove && !isActioning;
  return (
    <RequestActionMenu
      onView={onViewDetails && (() => onViewDetails(request))}
      onVoid={canDecide ? () => onDecision(request, "void") : undefined}
      onApprove={canDecide ? () => onDecision(request, "approve") : undefined}
      onReject={canDecide ? () => onDecision(request, "reject") : undefined}
      onDelete={onDelete && (() => onDelete(request))}
      isActioning={isActioning}
    />
  );
});
