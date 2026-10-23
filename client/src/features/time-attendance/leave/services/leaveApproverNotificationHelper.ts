import { supabase } from "@/lib/supabase";
import type { Employee } from "../types";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";

export interface LeaveApproverRecipients {
  requesterUserId: string | null;
  requesterUserIds: string[];
  supervisorEmp: Employee | null;
  supervisorUserId: string | null;
  supervisorUserIds: string[];
  supervisorName: string;
  hodEmp: Employee | null;
  hodUserId: string | null;
  hodUserIds: string[];
  hodName: string;
  hrReviewers: Array<{ emp: Employee | null; userId: string | null; userIds: string[]; name: string }>;
}

export async function resolveAuthUserIds(identifier: {
  employeeId?: string | null;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
}): Promise<string[]> {
  try {
    const { data: rpcUids, error: rpcErr } = await supabase.rpc("resolve_auth_user_ids", {
      p_employee_id: identifier.employeeId || null,
      p_email: identifier.email?.trim() || null,
      p_phone: identifier.phone?.trim() || null,
      p_name: identifier.name?.trim() || null,
    });
    if (!rpcErr && Array.isArray(rpcUids) && rpcUids.length > 0) {
      return rpcUids.filter(Boolean);
    }
  } catch {
    // ignore
  }

  const single = await resolveAuthUserId(identifier);
  return single ? [single] : [];
}

export async function resolveAuthUserId(identifier: {
  employeeId?: string | null;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
}): Promise<string | null> {
  try {
    // 1. Primary resolution via secure server RPC (bypasses RLS safely)
    const { data: rpcUid, error: rpcErr } = await supabase.rpc("resolve_auth_user_id", {
      p_employee_id: identifier.employeeId || null,
      p_email: identifier.email?.trim() || null,
      p_phone: identifier.phone?.trim() || null,
      p_name: identifier.name?.trim() || null,
    });
    if (!rpcErr && rpcUid) return rpcUid;

    // 2. Client-side fallback if RPC is unavailable
    const orConds: string[] = [];
    if (identifier.email?.trim()) orConds.push(`email.ilike.${identifier.email.trim()}`);
    if (identifier.phone?.trim()) {
      const cleanPhone = identifier.phone.replace(/[^0-9]/g, "");
      if (cleanPhone) orConds.push(`email.ilike.${cleanPhone}@phone.hrmsystem.local`);
    }
    if (identifier.name?.trim()) orConds.push(`display_name.ilike.%${identifier.name.trim()}%`);

    if (orConds.length > 0) {
      const { data } = await supabase.from("user_role_assignments").select("user_id").or(orConds.join(",")).limit(1);
      if (data && data.length > 0 && data[0].user_id) return data[0].user_id;
    }

    if (identifier.employeeId) {
      const { data: emp } = await supabase.from("employees").select("email, phone, first_name, last_name, display_name").eq("id", identifier.employeeId).maybeSingle();
      if (emp) {
        return resolveAuthUserId({ email: emp.email, phone: emp.phone, name: emp.display_name || `${emp.last_name || ""} ${emp.first_name || ""}`.trim() });
      }
    }
    return null;
  } catch (err) {
    console.warn("Error resolving auth user ID:", err);
    return null;
  }
}

export async function resolveLeaveApproverRecipients(requester?: Employee | null): Promise<LeaveApproverRecipients> {
  let reqEmp = requester;
  if (requester?.id && (!requester.reports_to || !requester.line_manager)) {
    const { data } = await supabase.from("employees").select("*").eq("id", requester.id).maybeSingle();
    if (data) reqEmp = data;
  }

  let supervisorEmp: Employee | null = null;
  let supervisorName = "—";
  let hodEmp: Employee | null = null;
  let hodName = "—";

  // 1. Resolve Supervisor
  if (reqEmp?.reports_to) {
    const { data } = await supabase.from("employees").select("*").eq("id", reqEmp.reports_to).maybeSingle();
    if (data) {
      supervisorEmp = data;
      supervisorName = formatKhmerFullName(data) || getLeaveEmployeeName(data);
    }
  }
  if (!supervisorEmp && reqEmp?.line_manager) {
    supervisorName = reqEmp.line_manager;
    const { data } = await supabase.from("employees").select("*").or(`display_name.ilike.%${supervisorName}%,full_name.ilike.%${supervisorName}%`).limit(1);
    if (data && data.length > 0) supervisorEmp = data[0];
  }

  // 2. Resolve Head of Department
  if (reqEmp?.head_of_department_id) {
    const { data } = await supabase.from("employees").select("*").eq("id", reqEmp.head_of_department_id).maybeSingle();
    if (data) {
      hodEmp = data;
      hodName = formatKhmerFullName(data) || getLeaveEmployeeName(data);
    }
  } else if (reqEmp?.department) {
    const { data: dept } = await supabase.from("departments").select("head_of_department_id, head_of_department_name").ilike("name", reqEmp.department.trim()).maybeSingle();
    if (dept?.head_of_department_id) {
      const { data } = await supabase.from("employees").select("*").eq("id", dept.head_of_department_id).maybeSingle();
      if (data) {
        hodEmp = data;
        hodName = formatKhmerFullName(data) || getLeaveEmployeeName(data);
      }
    } else if (dept?.head_of_department_name) {
      hodName = dept.head_of_department_name;
    }
  }

  // Avoid duplicate if supervisor is also HOD
  const isSamePerson = Boolean(
    (supervisorEmp?.id && hodEmp?.id && supervisorEmp.id === hodEmp.id) ||
    (supervisorName !== "—" && hodName !== "—" && supervisorName.toLowerCase().trim() === hodName.toLowerCase().trim())
  );
  if (isSamePerson) {
    hodEmp = null;
    hodName = "—";
  }

  // 3. Resolve Configured HR Reviewers (CC)
  let hrIds: string[] = [];
  try {
    const { data: setting } = await supabase
      .from("system_settings")
      .select("value")
      .eq("key", "leave_hr_reviewer_ids")
      .maybeSingle();
    if (setting?.value) {
      try {
        hrIds = JSON.parse(setting.value);
      } catch {
        hrIds = setting.value.split(",").map((s: string) => s.trim());
      }
    }
  } catch {
    // ignore
  }

  if (!hrIds || hrIds.length === 0) {
    try {
      const raw = localStorage.getItem("hrsystem_leave_hr_reviewer_ids");
      if (raw) hrIds = JSON.parse(raw);
    } catch {
      // ignore
    }
  }

  const hrReviewers: Array<{ emp: Employee | null; userId: string | null; userIds: string[]; name: string }> = [];
  if (hrIds && hrIds.length > 0) {
    const uuidIds = hrIds.filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));
    const codeIds = hrIds.filter((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

    const empMap = new Map<string, Employee>();

    if (uuidIds.length > 0) {
      const { data: empsById } = await supabase.from("employees").select("*").in("id", uuidIds);
      if (empsById) empsById.forEach((e) => empMap.set(e.id, e));
    }
    if (codeIds.length > 0) {
      const { data: empsByCode } = await supabase.from("employees").select("*").in("employee_code", codeIds);
      if (empsByCode) empsByCode.forEach((e) => empMap.set(e.id, e));
    }

    for (const e of empMap.values()) {
      if (e.id === reqEmp?.id) continue;
      const empDisplayName = formatKhmerFullName(e) || getLeaveEmployeeName(e);
      const uids = await resolveAuthUserIds({
        employeeId: e.id,
        email: e.email,
        phone: e.phone,
        name: empDisplayName,
      });
      hrReviewers.push({
        emp: e,
        userId: uids[0] || null,
        userIds: uids,
        name: empDisplayName,
      });
    }
  }

  const requesterUserIds = reqEmp ? await resolveAuthUserIds({ employeeId: reqEmp.id, email: reqEmp.email, phone: reqEmp.phone, name: formatKhmerFullName(reqEmp) || getLeaveEmployeeName(reqEmp) }) : [];
  const supervisorUserIds = supervisorEmp ? await resolveAuthUserIds({ employeeId: supervisorEmp.id, email: supervisorEmp.email, phone: supervisorEmp.phone, name: supervisorName }) : [];
  const hodUserIds = hodEmp ? await resolveAuthUserIds({ employeeId: hodEmp.id, email: hodEmp.email, phone: hodEmp.phone, name: hodName }) : [];

  return {
    requesterUserId: requesterUserIds[0] || null,
    requesterUserIds,
    supervisorEmp,
    supervisorUserId: supervisorUserIds[0] || null,
    supervisorUserIds,
    supervisorName,
    hodEmp,
    hodUserId: hodUserIds[0] || null,
    hodUserIds,
    hodName,
    hrReviewers,
  };
}
