/** What the Devices page works out from the records it was given. Unknown values stay unknown. */
import type { TerminalDevice, ClockLocation, TerminalEmployee } from "../../types";

export type DeviceStatus = NonNullable<TerminalDevice["connection_status"]>;
export type DeviceKind = "face" | "fingerprint" | null;
export type SortField = "device" | "bu" | "sync" | "status";

export const STATUS_VIEW: Record<DeviceStatus, { label: string; tone: string; help?: string }> = {
  online: { label: "Online", tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  offline: { label: "Offline", tone: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300", help: "Check its power and internet." },
  waiting: { label: "Waiting", tone: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300", help: "The machine has not contacted Samaki yet. Check its server settings." },
  off: { label: "Turned off", tone: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
};

export const statusOf = (device: TerminalDevice): DeviceStatus => device.connection_status ?? "waiting";

export function kindOf(device: TerminalDevice, locations: ClockLocation[]): DeviceKind {
  const type = locations.find((location) => location.id === device.work_location_id)?.clock_in_type;
  return type === "face" || type === "fingerprint" ? type : null;
}

/** Counted the same way as the turn-off warning: the device's BU, narrowed to its site when it has one. */
export const usersOf = (device: TerminalDevice, employees: TerminalEmployee[]) => employees.filter((employee) =>
  employee.branch_id === device.branch_id
  && (!device.work_location_id || employee.default_work_location_id === device.work_location_id)).length;

/** The numbers above the table, from every device the user can see. */
export function countByStatus(devices: TerminalDevice[]) {
  const counts: Record<DeviceStatus, number> = { online: 0, offline: 0, waiting: 0, off: 0 };
  devices.forEach((device) => { counts[statusOf(device)] += 1; });
  return { ...counts, turnedOn: devices.length - counts.off };
}

export interface DeviceFilters {
  search: string;
  bu: string;
  connection: string;
  type: string;
  status: string;
}

export function filterDevices(devices: TerminalDevice[], filters: DeviceFilters, locations: ClockLocation[]) {
  const needle = filters.search.trim().toLowerCase();
  return devices.filter((device) =>
    (!needle || [device.device_name, device.device_serial, device.device_model].some((value) => value?.toLowerCase().includes(needle)))
    && (!filters.bu || device.branch_id === filters.bu)
    && (!filters.connection || (device.device_ip ? "local" : "cloud") === filters.connection)
    && (!filters.type || (kindOf(device, locations) ?? "unknown") === filters.type)
    && (!filters.status || statusOf(device) === filters.status));
}

const SORT_VALUE: Record<SortField, (device: TerminalDevice) => string> = {
  device: (device) => device.device_name.toLowerCase(),
  bu: (device) => (device.branches?.name ?? "").toLowerCase(),
  sync: (device) => device.last_answer_at ?? "",
  status: statusOf,
};

export function sortDevices(devices: TerminalDevice[], field: SortField, ascending: boolean) {
  const value = SORT_VALUE[field];
  return [...devices].sort((a, b) => value(a).localeCompare(value(b)) * (ascending ? 1 : -1));
}

/** The first device that needs attention, otherwise the first one listed. */
export const defaultDevice = (devices: TerminalDevice[]) => devices.find((device) => statusOf(device) === "offline") ?? devices[0];

export function formatWhen(value: string, now = Date.now()) {
  const date = new Date(value);
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const day = (input: Date) => input.toLocaleDateString("en-CA", { timeZone: "Asia/Phnom_Penh" });
  const time = date.toLocaleTimeString("en-GB", { timeZone: "Asia/Phnom_Penh", hour: "2-digit", minute: "2-digit" });
  if (day(date) === day(new Date(now))) return `${time} today`;
  return `${date.toLocaleDateString("en-GB", { timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "short", year: "numeric" })}, ${time}`;
}
