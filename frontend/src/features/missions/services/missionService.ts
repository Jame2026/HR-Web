import { api } from "@/shared/lib/apiClient";
import type { MissionRecord, MissionTypeOption } from "../types";
import type { MissionStatus } from "../constants";

const ymd = (value: unknown): string =>
  typeof value === "string" && value ? value.slice(0, 10) : "";

export function parseMissionRecord(t: any): MissionRecord {
  const desc = t.description || "";
  let mission_type = t.mission_type || t.work_type || "";
  let mission_for: "daily" | "hourly" | "half_day" = "daily";

  const typeMatch = desc.match(/(?:Type|Task Type):\s*([^\n\(\]]+)/i);
  if (typeMatch && typeMatch[1]) {
    mission_type = typeMatch[1].trim();
  }

  const modeMatch = desc.match(/\((DAILY|HOURLY|HALF_DAY)\)/i);
  if (modeMatch && modeMatch[1]) {
    mission_for = modeMatch[1].toLowerCase() as any;
  }

  // The server returns the mission's own from_date/to_date. Only fall back to
  // legacy description markers or the creation date when those are absent —
  // otherwise a created mission would be dated by created_at (and collapse to
  // a single day) instead of the period it was created for.
  const startMatch = desc.match(/\[Start Date:\s*([^\]]+)\]/i);
  const from_date = ymd(t.from_date) || (startMatch ? startMatch[1].trim() : "") || ymd(t.due_date) || ymd(t.created_at);
  const to_date = ymd(t.to_date) || from_date;

  return {
    ...t,
    mission_type,
    mission_for,
    from_date,
    to_date,
  };
}

export async function fetchAllMissions(): Promise<MissionRecord[]> {
  try {
    const list = await api.get<any[]>("/missions?is_outside_work=any");
    return (list || [])
      .map(parseMissionRecord)
      .filter((m) => {
        const type = (m.mission_type || "").trim().toLowerCase();
        return type !== "outside work / mission" && type !== "outside work" && type !== "working outside";
      });
  } catch (err) {
    // Do not swallow the failure: an empty list would look identical to
    // "nothing was created", hiding an auth/scope/server error.
    console.error("Failed to fetch missions via backend API:", err);
    throw err;
  }
}

export async function fetchMissionById(id: string): Promise<MissionRecord | null> {
  try {
    const item = await api.get<any>(`/missions/${id}`);
    if (!item) return null;
    const parsed = parseMissionRecord(item);
    return {
      ...parsed,
      team_employees: item.team_employees ?? [],
      approvers: item.approvers ?? undefined,
      comments: item.comments ?? [],
      managed_by_global_approval: item.managed_by_global_approval ?? false,
      approval_instance_id: item.approval_instance_id ?? undefined,
    };
  } catch (err) {
    console.error(`Failed to fetch mission #${id} via backend API:`, err);
    return null;
  }
}


export async function addMissionComment(id: string, content: string) {
  return await api.post<any[]>(`/missions/${id}/comments`, { content });
}

export async function updateMissionAttachment(id: string, payload: { attachment_url: string; attachment_name?: string }): Promise<void> {
  await api.put(`/missions/${id}`, payload);
}

/** Soft-deletes a mission; the reason is kept in the audit log. */
export async function deleteMission(id: string, reason: string): Promise<void> {
  await api.delete(`/missions/${id}`, { body: JSON.stringify({ reason }) });
}

/** Voids a mission that is waiting for approval; only an approver of the waiting step may. */
export async function voidMissionApproval(id: string, remark: string): Promise<void> {
  await api.post(`/missions/${id}/void`, { remark });
}

export async function updateMissionStatus(id: string, status: MissionStatus): Promise<void> {
  await api.put(`/missions/${id}`, { status });
}

export async function fetchMissionTypes(): Promise<MissionTypeOption[]> {
  try {
    const list = await api.get<MissionTypeOption[]>("/missions/types");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function saveMissionTypes(types: MissionTypeOption[]): Promise<MissionTypeOption[]> {
  const updated = await api.put<MissionTypeOption[]>("/missions/types", types);
  return updated;
}
