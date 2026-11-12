export type ExitSettingTab = "exit-type" | "reason-type" | "status-type";

export interface ExitStatusTypeSetting {
  name: string;
  status: "active" | "inactive";
  color: string;
}

export const DEFAULT_EXIT_STATUS_TYPES: ExitStatusTypeSetting[] = [
  { name: "Suspended", status: "active", color: "#f59e0b" },
  { name: "Deactivated", status: "active", color: "#64748b" },
  { name: "Exited", status: "active", color: "#ef4444" },
  { name: "Blacklisted", status: "active", color: "#7f1d1d" },
];

export interface ExitTypeSetting {
  id: string;
  name: string;
  code?: string | null;
  remark?: string | null;
  status: "active" | "inactive";
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface ExitReasonTypeSetting {
  id: string;
  name: string;
  code?: string | null;
  remark?: string | null;
  status: "active" | "inactive";
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface SettingFormData {
  name: string;
  code?: string;
  remark?: string;
  status: "active" | "inactive";
  display_order: number;
}

export const DEFAULT_SETTING_FORM: SettingFormData = {
  name: "",
  code: "",
  remark: "",
  status: "active",
  display_order: 1,
};

