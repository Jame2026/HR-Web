import type { Task, Employee } from "@/features/operations/tasks/types";
export { DEFAULT_MISSION_TYPES, MISSION_TYPES_STORAGE_KEY, MISSION_FILTER_LABELS, MISSION_STATUS_LABELS } from "./constants";

export interface MissionRecord extends Task {
  mission_type?: string;
  mission_for?: "daily" | "hourly" | "half_day";
  from_date?: string;
  to_date?: string;
  team_members?: string[];
  total_days?: number;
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
