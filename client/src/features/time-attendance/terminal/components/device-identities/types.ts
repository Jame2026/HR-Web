export interface DeviceIdentification {
  id: string;
  employee_id: string;
  user_name: string;
  phone_name: string;
  device_uuid: string;
  site_name: string;
  manufacturer: string;
  os: "Android" | "iOS";
  model_info: string;
  request_date: string;
  status: "Approved" | "Pending" | "Rejected";
}

export type SortField =
  | "no"
  | "user_name"
  | "phone_name"
  | "site_name"
  | "manufacturer"
  | "request_date"
  | "status";

export type SortOrder = "asc" | "desc";

export const STORAGE_KEY = "hr_terminal_device_identifications_real";
