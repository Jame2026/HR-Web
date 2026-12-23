import type { LeaveRequest } from "../types";
import { decodeHtmlEntities } from "./leaveDisplayUtils";

export interface LeaveDecisionNote {
  key: string;
  label: "Approved by {{name}}" | "Rejected by {{name}}" | "Voided by {{name}}" | "Cancelled by employee";
  name: string;
  note: string;
}

const CLOSING_NOTE = /\s*\[(?:Voided by ([^:\]]+)|Cancelled by employee)(?::\s*([\s\S]*))?\]\s*$/i;

const DEFAULT_REMARK = /^(?:approved|rejected)$/i;

export function withoutClosingNote(reason: string): string {
  return reason.replace(CLOSING_NOTE, "").trim();
}

export function getLeaveDecisionNotes(request: Pick<LeaveRequest, "reason" | "approvers">): LeaveDecisionNote[] {
  const notes: LeaveDecisionNote[] = [...(request.approvers ?? [])].reverse().map((decision) => ({
    key: `${decision.id}:${decision.at}`,
    label: decision.action === "reject" ? "Rejected by {{name}}" : "Approved by {{name}}",
    name: decision.name,
    note: decodeHtmlEntities(decision.note).trim().replace(DEFAULT_REMARK, ""),
  }));
  const closing = CLOSING_NOTE.exec(request.reason ?? "");
  if (closing) {
    notes.push({
      key: "closing",
      label: closing[1] ? "Voided by {{name}}" : "Cancelled by employee",
      name: closing[1]?.trim() ?? "",
      note: decodeHtmlEntities(closing[2]).trim(),
    });
  }
  return notes;
}
