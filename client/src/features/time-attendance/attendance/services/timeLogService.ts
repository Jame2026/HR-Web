import { api } from "@/shared/lib/apiClient";
import { logActivity } from "@/lib/audit";
import type { WorkLocation } from "../types";

export interface SaveTimeLogParams {
  employeeId: string; date: string; time24h: string; logType: "in" | "out";
  logSiteId: string; sites: WorkLocation[]; remark: string; actorName: string; actorRole: string;
  effectiveBranch?: string | null; displayTime: string; customStatus?: "ontime" | "late";
  customLateMinutes?: number; workStartTime?: string; graceMinutes?: number;
}

export async function saveTimeLogRecord(params: SaveTimeLogParams) {
  const schedStart = params.workStartTime || "09:00";
  const [stH, stM] = schedStart.split(":").map(Number);
  const [inH, inM] = params.time24h.slice(0, 5).split(":").map(Number);
  const startMin = (Number.isFinite(stH) ? stH : 9) * 60 + (Number.isFinite(stM) ? stM : 0);
  const punchMin = inH * 60 + inM;
  const late = punchMin > startMin + (params.graceMinutes ?? 15);
  const status = params.customStatus || (late ? "late" : "ontime");
  const lateMinutes = params.customLateMinutes ?? (status === "late" ? punchMin - startMin : 0);
  const effectiveLocation = params.logSiteId && params.logSiteId !== "main" ? params.logSiteId : null;
  const notes = params.remark.trim() ? `[Time Log] ${params.remark.trim()}` : null;

  await api.post("/attendance/time-log", {
    employeeId: params.employeeId, date: params.date, time24h: params.time24h,
    logType: params.logType, branchId: params.effectiveBranch || null,
    workLocationId: effectiveLocation, status, lateMinutes, notes,
  });

  logActivity({
    module: "attendance", action: "created", entityType: "attendance_record",
    actorName: params.actorName, actorRole: params.actorRole,
    description: `Logged manual ${params.logType === "in" ? "Time In" : "Time Out"} (${params.displayTime}) on ${params.date}`,
    branchId: params.effectiveBranch,
  });
}
