import { supabase } from "@/lib/supabase";
import type { MissionRecord } from "../types";

export function parseMissionRecord(t: any): MissionRecord {
  const desc = t.description || "";
  let mission_type = "Official Mission";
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
  const { data, error } = await supabase
    .from("tasks")
    .select(
      "id, title, description, assigned_to, assigned_by, status, priority, due_date, completed_at, created_at, is_outside_work, work_status, work_checked_in_at, work_checked_out_at, work_lat, work_lng, work_accuracy_m, work_address, work_image_url, work_check_out_lat, work_check_out_lng, work_check_out_accuracy_m, work_check_out_address, work_check_out_image_url, work_media_urls, work_check_out_media_urls, employees!tasks_assigned_to_fkey(id, first_name, last_name, display_name, full_name, employee_code, biometric_user_id, department, avatar_url, branch_id, reports_to, line_manager)"
    )
    .eq("is_outside_work", true)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to fetch missions:", error);
    return [];
  }

  return (data || []).map(parseMissionRecord);
}

export async function deleteMission(id: string): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw error;
}

export async function updateMissionStatus(id: string, status: string): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw error;
}

