import type { Task, Employee } from "./types/record";
import type { MissionStatus } from "./constants";
import type { ApprovalProgress } from "@/features/system-admin-audit/approval-flows/types";
export { MISSION_FILTER_LABELS, MISSION_STATUS_LABELS } from "./constants";

export interface MissionRecord extends Omit<Task, "status"> {
  can_manage_mission?: boolean;
  can_comment?: boolean;
  status: MissionStatus;
  remark?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  mission_type?: string;
  mission_for?: "daily" | "hourly" | "half_day";
  from_date?: string;
  to_date?: string;
  team_members?: string[];
  mission_group_id?: string | null;
  team_employee_ids?: string[];
  mission_employee_count?: number;
  from_time?: string | null;
  to_time?: string | null;
  /** Who assigned or filed the mission. */
  assigned_by_employee?: { id?: string; first_name: string; last_name: string; display_name?: string | null; employee_code?: string | null; avatar_url?: string | null } | null;
  total_days?: number;
  work_type?: string;
  work_date?: string;
  comments?: MissionComment[];
  /** Set when a Global Approval flow manages this mission. */
  managed_by_global_approval?: boolean;
  /** Approval instance id, sent only to users allowed to view the approval. */
  approval_instance_id?: string | null;
  approval_progress?: ApprovalProgress;
  export_approvals?: { supervisor: MissionExportReviewer[]; department_head: MissionExportReviewer[] };
  /** Who the mission is waiting on, or who approved or rejected it. */
  approval_approver_names?: string[];
  /** Sent only to users who can approve, reject or void the waiting step now. */
  approval_decision_version?: number;
  updated_at?: string;
  team_employees?: Employee[];
  team_roster?: MissionRosterMember[];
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

export type MissionExportReviewer = {
  name: string;
  status: string;
  requestedAt: string;
  actionAt?: string;
  reason?: string;
};

export type MissionRosterMember = Pick<MissionRecord, "employees" | "status" | "managed_by_global_approval"> & {
  employee_id: string;
};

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
