export type TerminalTab =
  | "devices"
  | "clock-locations"
  | "employee-on-devices"
  | "device-migration";

export interface TerminalDevice {
  id: string;
  branch_id: string | null;
  work_location_id: string | null;
  device_name: string;
  device_serial: string;
  device_ip: string | null;
  device_port: number | null;
  device_model: string | null;
  firmware_version?: string | null;
  user_count?: number | null;
  fingerprint_count?: number | null;
  log_count?: number | null;
  status: "online" | "offline" | "connecting" | string;
  /** Worked out by the server when the list is read. */
  connection_status?: "off" | "waiting" | "online" | "offline";
  disabled_at?: string | null;
  clock_ins_today?: number;
  /** Last time the machine answered a request. */
  last_answer_at?: string | null;
  last_sync_at?: string | null;
  created_at?: string | null;
  branches?: { id: string; name: string } | null;
  work_locations?: { id: string; name: string } | null;
}

export interface ClockLocation {
  id: string;
  branch_id: string | null;
  name: string;
  description: string | null;
  address: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  geofence_radius_m: number | null;
  site_type?: string | null;
  clock_in_type?: string | null;
  status?: string | null;
  is_default?: boolean;
  is_four_punch_enabled?: boolean;
  branches?: { id: string; name: string } | null;
  device_count?: number;
  employee_count?: number;
}

export interface TerminalEmployee {
  id: string;
  first_name: string;
  last_name: string;
  employee_code?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  branch_id?: string | null;
  default_work_location_id?: string | null;
  biometric_user_id?: string | null;
  status?: string | null;
  department?: string | null;
  department_id?: string | null;
  departments?: { id: string; name: string } | null;
  position?: string | null;
  site?: string | null;
  working_location?: string | null;
  branches?: { id: string; name: string } | null;
  work_locations?: { id: string; name: string } | null;
}

export interface BiometricDeviceCommand {
  id: number | string;
  device_serial: string;
  command: string;
  status: "pending" | "sent" | "completed" | "failed" | string;
  created_at?: string | null;
  sent_at?: string | null;
  completed_at?: string | null;
}

export interface MigrationLog {
  id: string;
  source_serial: string;
  target_serial: string;
  source_name: string;
  target_name: string;
  user_count: number;
  status: "success" | "pending" | "failed";
  timestamp: string;
}

