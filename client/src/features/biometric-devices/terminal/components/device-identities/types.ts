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

export function formatRequestDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}
