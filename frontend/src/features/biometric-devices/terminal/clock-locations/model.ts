/** Shapes and pure rules of the Clock Locations page. The server repeats every check. */
export type ClockInType = "face" | "fingerprint" | "phone";
export type StatusLabel = "off" | "online" | "offline" | "ready" | "no_device" | "unavailable";

export interface ClockLocationItem {
  id: string;
  branch_id: string;
  name: string;
  clock_in_type: ClockInType | null;
  site_type: string | null;
  status: string | null;
  address: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  geofence_radius_m: number | null;
  devices: number;
  last_seen: string | null;
  status_label: StatusLabel;
  employees: { id: string; name: string }[];
  clock_ins_today: number;
}

export interface ClockLocationData {
  offlineMinutes: number;
  canManage: boolean;
  branches: { id: string; name: string; employees: number }[];
  locations: ClockLocationItem[];
}

export const CLOCK_IN_TYPES: readonly [ClockInType, string, string][] = [
  ["face", "Face", "ri-user-smile-line"],
  ["fingerprint", "Fingerprint", "ri-fingerprint-line"],
  ["phone", "Phone (GPS)", "ri-smartphone-line"],
];

export const STATUS_LABELS: Record<StatusLabel, [string, string]> = {
  online: ["Online", "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"],
  offline: ["Offline", "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"],
  ready: ["Ready", "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"],
  no_device: ["No device yet", "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300"],
  off: ["Turned off", "bg-muted text-muted-foreground"],
  unavailable: ["Not available", "bg-muted text-muted-foreground"],
};

export const hasPosition = (item: { latitude: number | null; longitude: number | null }) => item.latitude !== null && item.longitude !== null;

export interface LocationForm {
  name: string;
  branch_id: string;
  clock_in_type: ClockInType | "";
  site_type: string;
  status: "active" | "disabled";
  address: string;
  city: string;
  latitude: string;
  longitude: string;
  radius: string;
}

export function formFrom(location: ClockLocationItem | null, branchId: string): LocationForm {
  return {
    name: location?.name ?? "",
    branch_id: location?.branch_id ?? branchId,
    clock_in_type: location?.clock_in_type ?? "",
    site_type: location?.site_type ?? "Office",
    status: location?.status === "disabled" ? "disabled" : "active",
    address: location?.address ?? "",
    city: location?.city ?? (location ? "" : "Phnom Penh"),
    latitude: location?.latitude?.toString() ?? "",
    longitude: location?.longitude?.toString() ?? "",
    radius: (location?.geofence_radius_m ?? 100).toString(),
  };
}

/** The position typed in the form, when both numbers are usable. */
export function formPosition(form: LocationForm) {
  if (!form.latitude.trim() || !form.longitude.trim()) return null;
  const latitude = Number(form.latitude);
  const longitude = Number(form.longitude);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export type FormErrors = Partial<Record<"name" | "branch_id" | "clock_in_type" | "latitude" | "longitude" | "radius", string>>;

export function validateForm(form: LocationForm, existing: readonly ClockLocationItem[], editing: ClockLocationItem | null): FormErrors {
  const errors: FormErrors = {};
  const name = form.name.trim().toLowerCase();
  if (!name) errors.name = "Enter a location name.";
  else if (existing.some((item) => item.id !== editing?.id && item.branch_id === form.branch_id && item.name.trim().toLowerCase() === name)) {
    errors.name = "This BU already has a location with this name.";
  }
  if (!form.branch_id) errors.branch_id = "Choose a BU.";
  if (!form.clock_in_type) errors.clock_in_type = "Choose how employees clock in.";
  const latitude = form.latitude.trim();
  const longitude = form.longitude.trim();
  if (latitude && Math.abs(Number(latitude)) > 90 && Math.abs(Number(latitude)) <= 180) errors.latitude = "Latitude and longitude look swapped.";
  else if (latitude && !(Math.abs(Number(latitude)) <= 90)) errors.latitude = "Latitude must be between -90 and 90.";
  else if (!latitude && longitude) errors.latitude = "Fill in latitude and longitude together.";
  if (longitude && !(Math.abs(Number(longitude)) <= 180)) errors.longitude = "Longitude must be between -180 and 180.";
  else if (latitude && !longitude) errors.longitude = "Fill in latitude and longitude together.";
  if (form.clock_in_type === "phone" && !latitude && !longitude) errors.latitude = "Phone clock-in needs a GPS position.";
  const radius = Number(form.radius);
  const unchanged = editing?.geofence_radius_m === radius;
  if (!unchanged && !(Number.isInteger(radius) && radius >= 20 && radius <= 1000)) errors.radius = "Radius must be between 20 and 1000 metres.";
  return errors;
}

export function formPayload(form: LocationForm) {
  const position = formPosition(form);
  return {
    name: form.name.trim(),
    branch_id: form.branch_id,
    clock_in_type: form.clock_in_type || null,
    site_type: form.site_type,
    status: form.status,
    address: form.address.trim() || null,
    city: form.city.trim() || null,
    latitude: position?.latitude ?? null,
    longitude: position?.longitude ?? null,
    geofence_radius_m: Number(form.radius),
  };
}
