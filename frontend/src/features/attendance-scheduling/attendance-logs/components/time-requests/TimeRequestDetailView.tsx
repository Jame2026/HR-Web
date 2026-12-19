import { RequestDetailHeader } from "../RequestDetailHeader";
import { memo } from "react";
import type { TimeRequest, Employee } from "../../types";
import { TimeRequestDetailSections } from "./TimeRequestDetailSections";

interface TimeRequestDetailViewProps {
  request: TimeRequest;
  onBack: () => void;
  employee?: Employee | null;
  onRequestUpdated?: (request: TimeRequest) => void;
  canApprove?: boolean;
  isSuperAdmin?: boolean;
  onApprove?: (r: TimeRequest) => void;
  onRequestReject?: (r: TimeRequest) => void;
  onRequestVoid?: (r: TimeRequest) => void;
  onRequestDelete?: (r: TimeRequest) => void;
}

/**
 * Show request details and permitted actions, delegating decisions to the parent.
 */
export const TimeRequestDetailView = memo(function TimeRequestDetailView({
  request: r,
  onBack,
  employee,
  canApprove,
  isSuperAdmin,
  onApprove,
  onRequestReject,
  onRequestVoid,
  onRequestDelete,
  onRequestUpdated,
}: Readonly<TimeRequestDetailViewProps>) {
  return (
    <div className="w-full space-y-3 pb-8">
      <RequestDetailHeader title="Time Request Detail" request={r} employee={employee} onBack={onBack}
        onApprove={canApprove && onApprove ? () => onApprove(r) : undefined}
        onReject={canApprove && onRequestReject ? () => onRequestReject(r) : undefined}
        onVoid={canApprove && onRequestVoid ? () => onRequestVoid(r) : undefined}
        onDelete={isSuperAdmin && onRequestDelete ? () => onRequestDelete(r) : undefined}
      />
      <TimeRequestDetailSections request={r} onRequestUpdated={onRequestUpdated} />
    </div>
  );
});
