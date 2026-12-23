import { useUiText } from "@/hooks/useUiText";
import type { LeaveRequest } from "../../types";
import { getLeaveDecisionNotes } from "../../utils/leaveDecisionNotes";

interface LeaveDecisionNotesProps {
  request: Pick<LeaveRequest, "reason" | "approvers">;
  className?: string;
}

export function LeaveDecisionNotes({ request, className = "text-[11px] text-muted-foreground" }: Readonly<LeaveDecisionNotesProps>) {
  const $ui = useUiText();
  return getLeaveDecisionNotes(request).map(({ key, label, name, note }) => (
    <p key={key} className={`whitespace-normal break-words ${className}`}>
      {$ui(label as string, { name })}{note ? `: ${note}` : ""}
    </p>
  ));
}
