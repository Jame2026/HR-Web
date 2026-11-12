import type { LeaveRequest } from "../types";

export function normalizeLeaveRequest(r: LeaveRequest): LeaveRequest {
  const isCancelled =
    r.status === "cancelled" ||
    (r.status === "rejected" &&
      (r.reason?.startsWith("[Cancelled") ||
        r.reason?.includes("[Cancelled by employee]") ||
        r.reason?.includes("(Cancelled:")));
  return isCancelled ? { ...r, status: "cancelled" } : r;
}
