import { api } from "@/shared/lib/apiClient";
import { DEFAULT_MISSION_TYPES, type MissionRecord, type MissionTypeOption } from "../types";

export function parseMissionRecord(t: any): MissionRecord {
  const desc = t.description || "";
  let mission_type = t.mission_type || "Official Mission";
  let from_date = t.due_date ? t.due_date.split("T")[0] : t.created_at ? t.created_at.split("T")[0] : "";
  let to_date = from_date;
  let mission_for: "daily" | "hourly" | "half_day" = "daily";

  const typeMatch = desc.match(/(?:Type|Task Type):\s*([^\n\(\]]+)/i);
  if (typeMatch && typeMatch[1]) {
    mission_type = typeMatch[1].trim();
  }

  const modeMatch = desc.match(/\((DAILY|HOURLY|HALF_DAY)\)/i);
  if (modeMatch && modeMatch[1]) {
    mission_for = modeMatch[1].toLowerCase() as any;
  }

  const startMatch = desc.match(/\[Start Date:\s*([^\]]+)\]/i);
  if (startMatch && startMatch[1]) {
    from_date = startMatch[1].trim();
  }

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
    console.error("Failed to fetch missions via backend API:", err);
    return [];
  }
}

export async function fetchAllOutsideWork(): Promise<MissionRecord[]> {
  try {
    const list = await api.get<any[]>("/working-outside");
    return (list || []).map(parseMissionRecord);
  } catch (err) {
    console.error("Failed to fetch outside work via backend API:", err);
    return [];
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
    };
  } catch (err) {
    console.error(`Failed to fetch mission #${id} via backend API:`, err);
    return null;
  }
}

export async function fetchMissionComments(id: string) {
  try {
    return await api.get<any[]>(`/missions/${id}/comments`);
  } catch (err) {
    console.error(`Failed to fetch comments for mission #${id}:`, err);
    return [];
  }
}

export async function addMissionComment(id: string, content: string) {
  return await api.post<any[]>(`/missions/${id}/comments`, { content });
}

export async function updateMissionAttachment(id: string, payload: { attachment_url: string; attachment_name?: string }): Promise<void> {
  await api.patch(`/missions/${id}`, payload);
}

export async function deleteMission(id: string): Promise<void> {
  await api.delete(`/missions/${id}`);
}

export async function updateMissionStatus(id: string, status: string): Promise<void> {
  await api.patch(`/missions/${id}`, { status });
}

export async function checkInOutsideWork(payload: {
  record_id?: string;
  employee_code?: string;
  latitude: number;
  longitude: number;
  accuracy_m?: number | null;
  address?: string | null;
  image_url?: string | null;
  media_urls?: string[] | null;
}): Promise<any> {
  return await api.post("/working-outside/check-in", payload);
}

export async function checkOutOutsideWork(payload: {
  record_id?: string;
  employee_code?: string;
  latitude: number;
  longitude: number;
  accuracy_m?: number | null;
  address?: string | null;
  image_url?: string | null;
  media_urls?: string[] | null;
}): Promise<any> {
  return await api.post("/working-outside/check-out", payload);
}

export async function fetchMissionTypes(): Promise<MissionTypeOption[]> {
  try {
    const list = await api.get<MissionTypeOption[]>("/missions/types");
    if (Array.isArray(list) && list.length > 0) return list;
    return DEFAULT_MISSION_TYPES;
  } catch {
    return DEFAULT_MISSION_TYPES;
  }
}

export async function saveMissionTypes(types: MissionTypeOption[]): Promise<MissionTypeOption[]> {
  const updated = await api.put<MissionTypeOption[]>("/missions/types", types);
  return updated;
}
