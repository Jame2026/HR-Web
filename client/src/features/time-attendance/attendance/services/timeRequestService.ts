import { supabase } from "@/lib/supabase";
import { logActivity } from "@/lib/audit";
import type { TimeRequest, CreateTimeRequestPayload } from "../types";

export interface FetchTimeRequestsParams {
  branchId?: string | null;
  status?: string;
  startDate?: string;
  endDate?: string;
  searchQuery?: string;
}

export async function fetchTimeRequests(params: FetchTimeRequestsParams = {}): Promise<TimeRequest[]> {
  let query = supabase
    .from("time_requests")
    .select(`
      *,
      employees:employee_id (id, first_name, last_name, display_name, employee_code, avatar_url, department, division, role, position, site, employment_type, branch_id, reports_to),
      approvers:approver_id (id, first_name, last_name, display_name, employee_code, avatar_url),
      branches:branch_id (id, name),
      work_locations:work_location_id (id, name)
    `)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (params.branchId && params.branchId !== "all") {
    query = query.eq("branch_id", params.branchId);
  }

  if (params.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }

  if (params.startDate) {
    query = query.gte("date", params.startDate);
  }

  if (params.endDate) {
    query = query.lte("date", params.endDate);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error fetching time requests:", error);
    throw error;
  }

  const rawList = (data || []) as any[];
  const userIds = Array.from(new Set(rawList.map((r) => r.created_by).filter(Boolean)));
  const creatorsMap = new Map<string, string>();

  if (userIds.length > 0) {
    try {
      const { data: creatorEmps } = await supabase
        .from("employees")
        .select("id, user_id, first_name, last_name, display_name")
        .in("user_id", userIds);

      (creatorEmps || []).forEach((c: any) => {
        if (c.user_id) {
          creatorsMap.set(c.user_id, c.display_name || `${c.first_name || ""} ${c.last_name || ""}`.trim());
        }
      });
    } catch (e) {
      console.warn("Failed to load request creators:", e);
    }
  }

  return rawList.map((r) => {
    let requesterName = "";
    if (r.created_by && creatorsMap.has(r.created_by)) {
      requesterName = creatorsMap.get(r.created_by)!;
    } else if (r.employees) {
      requesterName = r.employees.display_name || `${r.employees.first_name || ""} ${r.employees.last_name || ""}`.trim();
    }
    return {
      ...r,
      requester_name: requesterName || "Staff",
    };
  }) as unknown as TimeRequest[];
}

export async function createTimeRequest(
  payload: CreateTimeRequestPayload,
  actorName: string = "HR Staff",
  actorRole: string = "hr_admin"
): Promise<TimeRequest> {
  // Resolve access from the authenticated database session, never the audit role argument.
  const { data: canCreate, error: permissionError } = await supabase.rpc("can_create_time_requests");
  if (permissionError) throw permissionError;
  if (canCreate !== true) {
    throw new Error("Employees cannot create Time Requests. Please contact HR.");
  }

  const insertPayload = {
    employee_id: payload.employee_id,
    branch_id: payload.branch_id || null,
    approver_id: payload.approver_id || null,
    date: payload.date,
    request_type: payload.request_type,
    requested_time_in: payload.requested_time_in || null,
    requested_time_out: payload.requested_time_out || null,
    work_location_id: payload.work_location_id || null,
    reason: payload.reason.trim(),
    remark: payload.remark?.trim() || null,
    attachment_url: payload.attachment_url || null,
    attachment_name: payload.attachment_name || null,
    status: "pending",
    created_by: payload.created_by || null,
  };

  const { data, error } = await supabase
    .from("time_requests")
    .insert(insertPayload)
    .select(`
      *,
      employees:employee_id (id, first_name, last_name, display_name, employee_code, avatar_url, department, role, position, site, employment_type, branch_id, reports_to),
      approvers:approver_id (id, first_name, last_name, display_name, employee_code, avatar_url),
      branches:branch_id (id, name),
      work_locations:work_location_id (id, name)
    `)
    .single();

  if (error) {
    console.error("Error creating time request:", error);
    throw error;
  }

  logActivity({
    module: "attendance",
    action: "created",
    entityType: "time_request",
    actorName,
    actorRole,
    description: `Created Time Request for employee on ${payload.date} (${payload.request_type})`,
    branchId: payload.branch_id,
  });

  return data as unknown as TimeRequest;
}

export interface ApproveTimeRequestParams {
  request: TimeRequest;
  approverEmployeeId: string;
  approverName: string;
  actorRole: string;
  workStartTime?: string;
  graceMinutes?: number;
}

export async function approveTimeRequest(params: ApproveTimeRequestParams): Promise<void> {
  const { request, approverEmployeeId, approverName, actorRole } = params;

  // Strict security check: employee cannot approve their own request
  if (request.employee_id === approverEmployeeId) {
    throw new Error("Employees are strictly not allowed to approve their own Time Request.");
  }

  // Strict supervisor-only rule: only the employee's designated supervisor can approve
  const isSupervisor = Boolean(
    approverEmployeeId &&
      ((request.approver_id && request.approver_id === approverEmployeeId) ||
        (request.employees?.reports_to && request.employees.reports_to === approverEmployeeId))
  );

  if (!isSupervisor) {
    throw new Error("Only the employee's designated supervisor can approve this Time Request.");
  }

  // 1. Mark request as approved
  const { error: updateReqErr } = await supabase
    .from("time_requests")
    .update({
      status: "approved",
      approved_by: approverEmployeeId,
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", request.id);

  if (updateReqErr) {
    console.error("Error approving time request:", updateReqErr);
    throw updateReqErr;
  }

  // 2. Sync to attendance_records using Option B: Tag in notes
  const tagNote = `[Time Request] Approved by ${approverName} | Reason: ${request.reason}`;

  const { data: existing, error: fetchErr } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("employee_id", request.employee_id)
    .eq("date", request.date)
    .is("deleted_at", null)
    .maybeSingle();

  if (fetchErr) throw fetchErr;

  const effectiveLocId = request.work_location_id || null;
  const inTime = request.requested_time_in ? request.requested_time_in.slice(0, 5) : null;
  const outTime = request.requested_time_out ? request.requested_time_out.slice(0, 5) : null;

  // Compute late minutes for clock_in against schedule
  let finalStatus: "ontime" | "late" = "ontime";
  let lateMinutes = 0;

  if (inTime) {
    const schedStart = params.workStartTime || "08:00";
    const grace = params.graceMinutes ?? 15;
    const [stH, stM] = schedStart.split(":").map(Number);
    const [inH, inM] = inTime.split(":").map(Number);
    const startMin = (isNaN(stH) ? 8 : stH) * 60 + (isNaN(stM) ? 0 : stM);
    const punchMin = inH * 60 + inM;
    const graceThresholdMin = startMin + grace;
    const isLate = punchMin > graceThresholdMin;
    lateMinutes = isLate ? punchMin - startMin : 0;
    finalStatus = isLate ? "late" : "ontime";
  }

  if (existing) {
    const newClockIn = inTime || existing.clock_in;
    const newClockOut = outTime || existing.clock_out;

    let hoursWorked = existing.hours_worked;
    if (newClockIn && newClockOut) {
      const [iH, iM] = newClockIn.slice(0, 5).split(":").map(Number);
      const [oH, oM] = newClockOut.slice(0, 5).split(":").map(Number);
      const totalM = oH * 60 + oM - (iH * 60 + iM);
      hoursWorked = totalM > 0 ? parseFloat((totalM / 60).toFixed(2)) : 0;
    }

    const mergedNotes = [existing.notes, tagNote].filter(Boolean).join(" | ");

    const updatePayload: any = {
      work_location_id: effectiveLocId || existing.work_location_id || null,
      clock_in_branch_id: request.branch_id || existing.clock_in_branch_id || null,
      hours_worked: hoursWorked,
      notes: mergedNotes,
    };

    if (inTime) {
      updatePayload.clock_in = inTime;
      updatePayload.status = finalStatus;
      updatePayload.late_minutes = lateMinutes;
    }

    if (outTime) {
      updatePayload.clock_out = outTime;
    }

    await supabase.from("attendance_records").update(updatePayload).eq("id", existing.id);
  } else {
    let hoursWorked: number | null = null;
    if (inTime && outTime) {
      const [iH, iM] = inTime.split(":").map(Number);
      const [oH, oM] = outTime.split(":").map(Number);
      const totalM = oH * 60 + oM - (iH * 60 + iM);
      hoursWorked = totalM > 0 ? parseFloat((totalM / 60).toFixed(2)) : 0;
    }

    await supabase.from("attendance_records").insert({
      employee_id: request.employee_id,
      date: request.date,
      clock_in: inTime,
      clock_out: outTime,
      clock_in_branch_id: request.branch_id || null,
      work_location_id: effectiveLocId,
      status: inTime ? finalStatus : "ontime",
      late_minutes: lateMinutes,
      hours_worked: hoursWorked,
      notes: tagNote,
    });
  }

  logActivity({
    module: "attendance",
    action: "updated",
    entityType: "time_request",
    actorName: approverName,
    actorRole,
    description: `Approved Time Request for employee on ${request.date} and synced to attendance`,
    branchId: request.branch_id,
  });
}

export interface RejectTimeRequestParams {
  requestId: string;
  approverEmployeeId: string;
  rejectionReason: string;
  approverName: string;
  actorRole: string;
}

export async function rejectTimeRequest(params: RejectTimeRequestParams): Promise<void> {
  const { requestId, approverEmployeeId, rejectionReason, approverName, actorRole } = params;

  // Strict supervisor verification: fetch request to ensure caller is supervisor
  const { data: request, error: fetchErr } = await supabase
    .from("time_requests")
    .select("employee_id, approver_id, employees:employee_id(reports_to)")
    .eq("id", requestId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;

  if (request) {
    if (request.employee_id === approverEmployeeId) {
      throw new Error("Employees are strictly not allowed to reject their own Time Request.");
    }

    const isSupervisor = Boolean(
      approverEmployeeId &&
        ((request.approver_id && request.approver_id === approverEmployeeId) ||
          ((request.employees as any)?.reports_to && (request.employees as any).reports_to === approverEmployeeId))
    );

    if (!isSupervisor) {
      throw new Error("Only the employee's designated supervisor can reject this Time Request.");
    }
  }

  const { error } = await supabase
    .from("time_requests")
    .update({
      status: "rejected",
      rejection_reason: rejectionReason.trim(),
      approved_by: approverEmployeeId,
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", requestId);

  if (error) {
    console.error("Error rejecting time request:", error);
    throw error;
  }

  logActivity({
    module: "attendance",
    action: "updated",
    entityType: "time_request",
    actorName: approverName,
    actorRole,
    description: `Rejected Time Request with reason: ${rejectionReason.trim()}`,
  });
}
