import { useContext, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { toast } from "@/components/Toast";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { FilterDropdown, type FilterDropdownOption } from "@/shared/components/ui/filter-dropdown";
import { badgeStyle, StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import type { BiometricDeviceCommand, ClockLocation, TerminalDevice, TerminalEmployee } from "../types";
import { DevicePanel, type DeviceActions } from "./devices/DevicePanel";
import {
  countByStatus, defaultDevice, filterDevices, formatWhen, kindOf, sortDevices, STATUS_VIEW, statusOf, usersOf,
  type DeviceFilters, type DeviceStatus, type SortField,
} from "./devices/deviceView";

interface DevicesTabProps {
  devices: TerminalDevice[];
  locations: ClockLocation[];
  employees: TerminalEmployee[];
  commands: BiometricDeviceCommand[];
  loading: boolean;
  failed: boolean;
  /** The device just saved, to be selected. */
  focusId?: string;
  branches?: { id: string; name: string }[];
  onRetry: () => void;
  onRefresh: () => void;
  onOpenAddDevice: () => void;
  onOpenEditDevice: DeviceActions["onEdit"];
  onDeleteDevice: DeviceActions["onDelete"];
  onTestPing: DeviceActions["onTestPing"];
  onSyncEmployees: DeviceActions["onSync"];
  onTogglePower: DeviceActions["onTogglePower"];
  testingPingId: string | null;
  syncingDeviceId: string | null;
}

const PAGE_SIZE = 15;
const REFRESH_MS = 30_000;
const CARDS: [DeviceStatus, string, string][] = [
  ["online", "Online", "text-emerald-700"],
  ["offline", "Offline", "text-red-700"],
  ["waiting", "Waiting to connect", "text-amber-700"],
  ["off", "Turned off", "text-slate-700 dark:text-slate-300"],
];
const WIDE = "(min-width: 1280px)";

function useWideScreen() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const update = () => setWide(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide;
}

/** Keeps the statuses current and says when a waiting machine connects. */
function useLiveStatus(devices: TerminalDevice[], onRefresh: () => void) {
  const $ui = useAppUiText();
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;
  const previous = useRef(new Map<string, DeviceStatus>());
  useEffect(() => {
    const timer = window.setInterval(() => refresh.current(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    devices.forEach((device) => {
      if (previous.current.get(device.id) === "waiting" && statusOf(device) === "online") {
        toast($ui("Success"), $ui("{{value0}} is connected.", { value0: device.device_name }), "success");
      }
    });
    previous.current = new Map(devices.map((device) => [device.id, statusOf(device)]));
  }, [devices, $ui]);
}

export function DevicesTab(props: Readonly<DevicesTabProps>) {
  const { devices, locations, employees, commands, loading, failed, focusId, branches } = props;
  const $ui = useAppUiText();
  const preferences = useContext(StatusPreferences);
  const { columns, hiddenColumns, hiddenControls } = preferences;
  const [params, setParams] = useSearchParams();
  const [sort, setSort] = useState<{ field: SortField; ascending: boolean }>({ field: "device", ascending: true });
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const wide = useWideScreen();
  useLiveStatus(devices, props.onRefresh);
  useEffect(() => { if (focusId) setSelectedId(focusId); }, [focusId]);

  const filters: DeviceFilters = {
    search: params.get("search") ?? "", bu: params.get("bu") ?? "", connection: params.get("connection") ?? "",
    type: params.get("type") ?? "", status: params.get("status") ?? "",
  };
  const setFilter = (key: keyof DeviceFilters, value: string) => {
    setPage(1);
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value && value !== "all") next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: key === "search" });
  };

  const counts = countByStatus(devices);
  const shown = sortDevices(filterDevices(devices, filters, locations), sort.field, sort.ascending);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const selected = devices.find((device) => device.id === selectedId) ?? defaultDevice(shown);
  // Fix the first choice, so a refresh does not move the selection.
  useEffect(() => { if (!selectedId && selected) setSelectedId(selected.id); }, [selectedId, selected]);

  const showColumn = (name: "BU" | "Brand" | "Status") => !hiddenColumns?.includes(name);
  const kindLabel = (device: TerminalDevice) => {
    const kind = kindOf(device, locations);
    return kind ? $ui(kind === "face" ? "Face" : "Fingerprint") : $ui("Not available");
  };
  const statusLabel = (status: DeviceStatus) => {
    const saved = status === "online" ? "Active" : status === "offline" ? "Inactive" : null;
    return (saved && preferences.labels?.[saved]) || $ui(STATUS_VIEW[status].label);
  };
  const statusStyle = (status: DeviceStatus) => {
    if (status === "online") return badgeStyle(preferences.Active);
    return status === "offline" ? badgeStyle(preferences.Inactive) : undefined;
  };
  const statusNote = (device: TerminalDevice) => {
    const status = statusOf(device);
    if (status === "off") return device.disabled_at ? `${$ui("Turned off")} ${formatWhen(device.disabled_at)}` : "";
    if (!device.last_sync_at) return $ui("Never connected");
    return `${$ui(status === "offline" ? "Offline since" : "Last contact")} ${formatWhen(device.last_sync_at)}`;
  };

  const options = (allLabel: string, list: [string, string][]): FilterDropdownOption[] =>
    [{ value: "all", label: $ui(allLabel) }, ...list.map(([value, label]) => ({ value, label }))];
  const filterList: { key: keyof DeviceFilters; control: string; label: string; options: FilterDropdownOption[] }[] = [
    { key: "bu", control: "BU", label: "All BUs", options: options("All BUs", (branches ?? []).map((branch) => [branch.id, branch.name])) },
    { key: "connection", control: "Connection Type", label: "All connections", options: options("All connections", [["cloud", $ui("Cloud push")], ["local", $ui("Local network")]]) },
    { key: "type", control: "Device Type", label: "All device types", options: options("All device types", [["face", $ui("Face")], ["fingerprint", $ui("Fingerprint")], ["unknown", $ui("Not available")]]) },
    { key: "status", control: "Status", label: "All statuses", options: options("All statuses", CARDS.map(([status]) => [status, statusLabel(status)])) },
  ];

  const sortButton = (label: string, field: SortField) => (
    <button type="button" className="flex min-h-11 items-center gap-1" aria-pressed={sort.field === field}
      onClick={() => setSort({ field, ascending: sort.field === field ? !sort.ascending : true })}>
      {label}<i className="ri-expand-up-down-line text-xs text-muted-foreground" aria-hidden="true" />
    </button>
  );
  const header = (label: string, field?: SortField) => (
    <th className="px-4 py-2 text-left font-semibold" aria-sort={field === sort.field ? (sort.ascending ? "ascending" : "descending") : undefined}>
      {field ? sortButton(label, field) : label}
    </th>
  );
  const columnName = (name: "BU" | "Brand" | "Status", fallback: string) => columns?.[name]?.label?.trim() || $ui(fallback);

  const panel = selected && (
    <DevicePanel device={selected} kind={kindOf(selected, locations)} users={usersOf(selected, employees)}
      syncing={props.syncingDeviceId === selected.id} testing={props.testingPingId === selected.id}
      onEdit={props.onOpenEditDevice} onDelete={props.onDeleteDevice} onTestPing={props.onTestPing}
      onSync={props.onSyncEmployees} onTogglePower={props.onTogglePower} />
  );

  const select = (id: string) => {
    setSelectedId(id);
    if (!wide) setDrawerOpen(true);
  };

  let body;
  if (loading && !devices.length) body = <p role="status" className="p-10 text-center text-sm text-muted-foreground">{$ui("Loading devices...")}</p>;
  else if (failed && !devices.length) {
    body = (
      <div role="alert" className="space-y-3 p-10 text-center text-sm">
        <p>{$ui("Could not load terminal data")}</p>
        <Button type="button" variant="outline" onClick={props.onRetry}>{$ui("Retry")}</Button>
      </div>
    );
  } else if (!devices.length) {
    body = (
      <div className="space-y-3 p-10 text-center text-sm">
        <p className="font-semibold">{$ui("No devices yet")}</p>
        <Button type="button" onClick={props.onOpenAddDevice}>{$ui("Add New Device")}</Button>
      </div>
    );
  } else if (!shown.length) body = <p role="status" className="p-10 text-center text-sm text-muted-foreground">{$ui("No results match these filters.")}</p>;
  else {
    body = (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-muted">
            <tr className="whitespace-nowrap">
              {header($ui("Device"), "device")}
              {showColumn("BU") && header(columnName("BU", "BU"), "bu")}
              {showColumn("Brand") && header(columnName("Brand", "Brand and type"))}
              {header($ui("Connection"))}
              {showColumn("Status") && (
                <th className="px-4 py-2 text-left font-semibold">
                  <div className="flex gap-4">{sortButton(columnName("Status", "Status"), "status")}{sortButton($ui("Last sync"), "sync")}</div>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((device) => {
              const status = statusOf(device);
              const style = statusStyle(status);
              return (
                <tr key={device.id} onClick={() => select(device.id)} aria-selected={device.id === selected?.id}
                  className={`cursor-pointer ${device.id === selected?.id ? "bg-primary/10" : "hover:bg-accent"}`}>
                  <td className="px-4 py-3">
                    <button type="button" className="text-left font-semibold text-primary" onClick={(event) => { event.stopPropagation(); select(device.id); }}>{device.device_name}</button>
                    <span className="block text-xs text-muted-foreground">{device.device_serial}</span>
                  </td>
                  {showColumn("BU") && (
                    <td className="px-4 py-3">{device.branches?.name ?? $ui("Unassigned")}<span className="block text-xs text-muted-foreground">{device.work_locations?.name ?? $ui("Main BU Location")}</span></td>
                  )}
                  {showColumn("Brand") && (
                    <td className="px-4 py-3">{device.device_model || $ui("Not available")}<span className="block text-xs text-muted-foreground">{kindLabel(device)}</span></td>
                  )}
                  <td className="whitespace-nowrap px-4 py-3">{$ui(device.device_ip ? "Local network" : "Cloud push")}</td>
                  {showColumn("Status") && (
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${style ? "" : STATUS_VIEW[status].tone}`} style={style}>{statusLabel(status)}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">{statusNote(device)}</span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="space-y-4 font-sans text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">{$ui("Devices")}</h1>
          <p className="text-sm text-muted-foreground">{$ui("Machines that send clock-ins to Samaki.")}</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" className="min-h-11" onClick={props.onOpenAddDevice}>+ {$ui("Add New Device")}</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11" aria-label={$ui("More Device actions")}><i className="ri-more-line" aria-hidden="true" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onSelect={() => devices.forEach(props.onTestPing)}>{$ui("Test All Connections")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => devices.filter((device) => statusOf(device) !== "off").forEach(props.onSyncEmployees)}>{$ui("Sync All Devices")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setShowQueue((value) => !value)}>{$ui("View Command Queue")}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <StatusStyleMenuItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map(([status, label, tone]) => {
          let value = loading && !devices.length ? "…" : String(counts[status]);
          if (failed && !devices.length) value = $ui("Not available");
          else if (status === "online" && !loading) value = $ui("{{value0}} of {{value1}}", { value0: counts.online, value1: counts.turnedOn });
          return (
            <button key={status} type="button" aria-pressed={filters.status === status}
              onClick={() => setFilter("status", filters.status === status ? "" : status)}
              className={`rounded-xl border bg-card p-4 text-left ${filters.status === status ? "border-primary" : "border-border"}`}>
              <span className="block text-sm text-muted-foreground">{$ui(label)}</span>
              <span className={`text-2xl font-bold ${tone}`}>{value}</span>
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label={$ui("Devices")} className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="space-y-3 p-4">
            <input type="search" value={filters.search} onChange={(event) => setFilter("search", event.target.value)}
              aria-label={$ui("Search devices")} placeholder={$ui("Search devices...")} className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm" />
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 [&>button]:h-11 [&>button]:min-w-0 [&>button]:shrink">
              {filterList.filter((filter) => !hiddenControls?.includes(filter.control as never)).map((filter) => (
                <FilterDropdown key={filter.key} label={$ui(filter.label)} value={filters[filter.key] || "all"} options={filter.options}
                  onChange={(value) => setFilter(filter.key, value)} />
              ))}
            </div>
          </div>
          {body}
          {pages > 1 && (
            <div className="flex items-center justify-end gap-3 border-t border-border p-3 text-sm">
              <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className="min-h-11 rounded-lg border border-border px-4 disabled:opacity-40">{$ui("Previous")}</button>
              <span>{$ui("{{value0}} of {{value1}}", { value0: current, value1: pages })}</span>
              <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className="min-h-11 rounded-lg border border-border px-4 disabled:opacity-40">{$ui("Next")}</button>
            </div>
          )}
        </section>
        {wide && panel && <aside className="rounded-xl border border-border bg-card p-5">{panel}</aside>}
      </div>

      {!wide && (
        <Dialog open={drawerOpen && Boolean(panel)} onOpenChange={setDrawerOpen}>
          <DialogContent className="left-auto right-0 top-0 block h-dvh max-h-dvh w-full max-w-md translate-x-0 translate-y-0 overflow-y-auto pt-12">
            <DialogTitle className="sr-only">{selected?.device_name}</DialogTitle>
            <DialogDescription className="sr-only">{$ui("Device details")}</DialogDescription>
            {panel}
          </DialogContent>
        </Dialog>
      )}

      {showQueue && (
        <section className="space-y-2 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{$ui("ZKTeco Hardware Command Queue")}</h2>
            <button type="button" className="min-h-11 w-11" aria-label={$ui("Close")} onClick={() => setShowQueue(false)}><i className="ri-close-line" aria-hidden="true" /></button>
          </div>
          {!commands.length && <p className="text-sm text-muted-foreground">{$ui("No recent commands queued for terminals.")}</p>}
          <div className="max-h-48 space-y-1 overflow-y-auto font-mono text-xs">
            {commands.map((command) => (
              <p key={command.id} className="flex justify-between gap-2 rounded bg-muted p-2">
                <span className="truncate">{command.device_serial} {command.command}</span><span className="font-bold">{command.status}</span>
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
