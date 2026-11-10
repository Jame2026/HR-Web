import { api } from "@/shared/lib/apiClient";
import type { Employee } from "../types";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";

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
  try { return await api.post<string[]>("/reference/resolve-user-ids", identifier); } catch { return []; }
}

export async function resolveAuthUserId(identifier: {
  employeeId?: string | null;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
}): Promise<string | null> {
  try {
    const ids = await api.post<string[]>("/reference/resolve-user-ids", identifier);
    if (ids?.[0]) return ids[0];
  } catch (err) { console.warn("Error resolving auth user ID:", err); }
  return null;
}

export async function resolveLeaveApproverRecipients(requester?: Employee | null): Promise<LeaveApproverRecipients> {
  let reqEmp = requester;
  if (requester?.id && (!requester.reports_to || !requester.line_manager)) {
    const data = await api.get<any>(`/employees/${requester.id}`);
    if (data) reqEmp = data;
  }

  let supervisorEmp: Employee | null = null;
  let supervisorName = "—";
  let hodEmp: Employee | null = null;
  let hodName = "—";

  // 1. Resolve Supervisor
  if (reqEmp?.reports_to) {
    const data = await api.get<any>(`/employees/${reqEmp.reports_to}`);
    if (data) {
      supervisorEmp = data;
      supervisorName = formatKhmerFullName(data) || getLeaveEmployeeName(data);
    }
  }
  if (!supervisorEmp && reqEmp?.line_manager) {
    supervisorName = reqEmp.line_manager;
    const data = await api.get<any[]>(`/employees/directory?search=${encodeURIComponent(supervisorName)}`);
    if (data && data.length > 0) supervisorEmp = data[0];
  }

  // 2. Resolve Head of Department
  if (reqEmp?.head_of_department_id) {
    const data = await api.get<any>(`/employees/${reqEmp.head_of_department_id}`);
    if (data) {
      hodEmp = data;
      hodName = formatKhmerFullName(data) || getLeaveEmployeeName(data);
    }
  } else if (reqEmp?.department) {
    const departments = await api.get<any[]>("/reference/departments");
    const dept = departments.find((item) => item.name?.toLowerCase() === reqEmp.department.trim().toLowerCase());
    if (dept?.head_of_department_id) {
      const data = await api.get<any>(`/employees/${dept.head_of_department_id}`);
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
    const settingValue = await api.get<string | null>("/reference/leave-hr-reviewers");
    if (settingValue) {
      try {
        hrIds = JSON.parse(settingValue);
      } catch {
        hrIds = settingValue.split(",").map((s: string) => s.trim());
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
      const empsById = await api.get<any[]>("/employees/directory");
      empsById.filter((e) => uuidIds.includes(e.id)).forEach((e) => empMap.set(e.id, e));
    }
    if (codeIds.length > 0) {
      await Promise.all(codeIds.map(async (code) => {
        const matches = await api.get<any[]>(`/employees/directory?employeeCode=${encodeURIComponent(code)}`);
        matches.forEach((e) => empMap.set(e.id, e));
      }));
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
