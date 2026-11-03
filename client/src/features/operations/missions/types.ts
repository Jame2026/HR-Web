import type { Task, Employee } from "@/features/operations/tasks/types";
export { DEFAULT_MISSION_TYPES, MISSION_TYPES_STORAGE_KEY, MISSION_FILTER_LABELS, MISSION_STATUS_LABELS } from "./constants";

export interface MissionRecord extends Task {
  remark?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  mission_type?: string;
  mission_for?: "daily" | "hourly" | "half_day";
  from_date?: string;
  to_date?: string;
  team_members?: string[];
  team_employee_ids?: string[];
  total_days?: number;
  work_type?: string;
  work_date?: string;
  comments?: MissionComment[];
  team_employees?: Employee[];
  approvers?: {
    supervisor?: {
      name: string;
      avatar_url?: string;
      position?: string;
    };
    headOfDepartment?: {
      name: string;
      avatar_url?: string;
      position?: string;
    };
  };
}

export interface MissionComment {
  id: string;
  mission_id: string;
  user_id?: string;
  user_name: string;
  user_avatar?: string;
  content: string;
  created_at: string;
}

export interface MissionTypeOption {
  id: string;
  code: string;
  name: string;
  remark?: string;
  description?: string;
  status: "Active" | "Disabled" | "active" | "inactive";
  color?: string;
}

export interface MissionDateRange {
  start: string;
  end: string;
  label: string;
}

export interface MissionApproverInfo {
  supervisorName: string;
  supervisorAvatarUrl?: string;
  supervisorPosition?: string;
  hodName: string;
  hodAvatarUrl?: string;
  hodPosition?: string;
  isSpecificHod: boolean;
}

export type { Employee };
