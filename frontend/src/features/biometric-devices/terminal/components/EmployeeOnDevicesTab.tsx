import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { exportEmployeeDevicesPDF, exportEmployeeDevicesXLSX, type EmployeeDeviceExport } from "../exports/employeeDevicesExport";
import type { TerminalDevice, TerminalEmployee } from "../types";
import { RegisterFingerprintModal } from "./RegisterFingerprintModal";
import { useEnrollments, type EnrollmentDevice, type EnrollmentRow, type EnrollmentStatus } from "./enrollment/useEnrollments";

const PAGE_SIZE = 20;
const GREY = "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
const RED = "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300";
const GREEN = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300";
const BLUE = "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300";

const STATUSES: Record<EnrollmentStatus, { label: string; next: string; tone: string }> = {
  no_pin: { label: "No PIN", next: "Give a PIN first", tone: RED },
  not_added: { label: "Not added", next: "Can be added now", tone: GREY },
  waiting: { label: "Waiting", next: "Waiting for the device to answer", tone: BLUE },
  on_device: { label: "On device", next: "Scan status not available", tone: GREY },
  ready: { label: "Ready", next: "Can clock in", tone: GREEN },
  removing: { label: "Removing", next: "Will be removed when the device answers", tone: GREY },
  failed: { label: "Failed", next: "The device returned an error", tone: RED },
};
const DEVICE_TONES = { online: GREEN, offline: RED, waiting: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300", off: GREY };
const DEVICE_LABELS = { online: "Online", offline: "Offline", waiting: "Waiting", off: "Turned off" };

type SortKey = "name" | "department" | "pin" | "status";

const sortValue = (row: EnrollmentRow, key: SortKey) => (key === "status" ? row.status : row[key] ?? "");

interface Props {
  devices: TerminalDevice[];
  onAutoAssignPins: () => Promise<void> | void;
}

function DeviceCards({ devices, selected, onSelect }: Readonly<{ devices: EnrollmentDevice[]; selected: string; onSelect: (id: string) => void }>) {
  const $ui = useAppUiText();
  if (devices.length > 8) {
    const label = (device: EnrollmentDevice) => `${device.name} (${device.serial})`;
    const current = devices.find((device) => device.id === selected);
    return (
      <label className="block text-sm font-medium">
        {$ui("Device")}
        <input key={selected} list="enrollment-devices" defaultValue={current ? label(current) : ""} onFocus={(event) => event.target.select()}
          onChange={(event) => { const match = devices.find((device) => label(device) === event.target.value); if (match) onSelect(match.id); }}
          className="mt-1 h-11 w-full max-w-md rounded-lg border border-border bg-card px-3 font-normal" />
        <datalist id="enrollment-devices">{devices.map((device) => <option key={device.id} value={label(device)} />)}</datalist>
      </label>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {devices.map((device) => (
        <button key={device.id} type="button" aria-pressed={device.id === selected} onClick={() => onSelect(device.id)}
          className={`rounded-xl border-2 p-4 text-left ${device.id === selected ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
          <span className="flex items-start justify-between gap-2">
            <span className="font-semibold">{device.name}</span>
            <span className={`shrink-0 rounded-full px-3 py-0.5 text-xs font-semibold ${DEVICE_TONES[device.connection_status]}`}>{$ui(DEVICE_LABELS[device.connection_status])}</span>
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">
            {device.bu ?? $ui("Not available")} · {device.kinds.length ? device.kinds.map((kind) => $ui(kind === "face" ? "Face" : "Fingerprint")).join(", ") : $ui("Not available")}
          </span>
          <span className="mt-2 block text-sm font-semibold">{$ui("{{value0}} of {{value1}} ready to clock in", { value0: device.ready, value1: device.employees })}</span>
        </button>
      ))}
    </div>
  );
}

export function EmployeeOnDevicesTab({ devices: allDevices, onAutoAssignPins }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [params, setParams] = useSearchParams();
  const { data, failed, reload } = useEnrollments(params.get("device") ?? "");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({ key: "name", ascending: true });
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<EnrollmentRow>();
  const [pinText, setPinText] = useState("");
  const [fingerprint, setFingerprint] = useState<EnrollmentRow>();

  const device = data?.devices.find((entry) => entry.id === data.selected_id);
  const rows = data?.rows ?? [];
  const needle = search.trim().toLowerCase();
  const shown = rows
    .filter((row) => !needle || [row.name, row.kh_name, row.code, row.pin].some((value) => value?.toLowerCase().includes(needle)))
    .sort((a, b) => sortValue(a, sort.key).localeCompare(sortValue(b, sort.key), undefined, { numeric: true }) * (sort.ascending ? 1 : -1));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const addable = shown.filter((row) => row.status === "not_added" && row.active && !row.other_bu);
  const inactive = rows.filter((row) => !row.active);

  function selectDevice(id: string) {
    setPage(1);
    setParams((previous) => { const next = new URLSearchParams(previous); next.set("device", id); return next; });
  }

  async function run(work: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    try {
      toast($ui("Success"), await work(), "success");
    } catch (error) {
      toast($ui("Error"), error instanceof Error ? error.message : $ui("Failed to save"), "error");
    } finally {
      setBusy(false);
      await reload();
    }
  }

  const path = `/terminal/devices/${device?.id}/employees`;
  const add = (list: EnrollmentRow[]) => run(async () => {
    const result = await api.post<{ added: number; skipped_no_pin: number }>(`${path}/add`, { employeeIds: list.slice(0, 500).map((row) => row.id) });
    return $ui("{{value0}} added, {{value1}} skipped: no PIN.", { value0: result.added, value1: result.skipped_no_pin });
  });

  async function addAll() {
    if (!await confirmAction($ui("Add {{value0}} employees to {{value1}}?", { value0: addable.length, value1: device!.name }))) return;
    await add(addable);
  }

  async function remove(list: EnrollmentRow[]) {
    const warning = list.length === 1
      ? $ui("This employee will not be able to clock in on {{value0}}.", { value0: device!.name })
      : $ui("{{value0}} employees will not be able to clock in on {{value1}}.", { value0: list.length, value1: device!.name });
    if (!await confirmAction(`${warning} ${$ui("Their finger or face data will be deleted from this machine, and they must scan again if added later.")}`)) return;
    await run(async () => {
      await api.post(`${path}/remove`, { employeeIds: list.map((row) => row.id) });
      return $ui("Removal requested. The device will answer the next time it contacts Samaki.");
    });
  }

  const cancel = (row: EnrollmentRow) => run(async () => {
    await api.post(`${path}/cancel`, { employeeId: row.id });
    return $ui("Request cancelled");
  });
  const giveAssignPin = async (row: EnrollmentRow) => {
    if (!await confirmAction($ui("Give the next free PIN to {{value0}}?", { value0: row.name }))) return;
    await run(async () => {
      const result = await api.post<{ pin: string }>(`/terminal/employees/${row.id}/assign-pin`);
      return $ui("PIN {{value0}} assigned", { value0: result.pin });
    });
  };
  async function autoAssign() {
    if (!data?.without_pin) return toast($ui("All Assigned"), $ui("All active employees already have biometric PINs configured."), "info");
    if (!await confirmAction($ui("{{value0}} employees will get a PIN. Continue?", { value0: data.without_pin }))) return;
    await onAutoAssignPins();
    await reload();
  }
  async function savePin() {
    const row = editing!;
    await run(async () => {
      await api.put(`/terminal/employees/${row.id}/device-user-id`, { biometric_user_id: pinText.trim() || null });
      setEditing(undefined);
      return $ui("Saved");
    });
  }

  function exportData(): EmployeeDeviceExport {
    const unknown = $ui("Not available");
    return {
      device: device!.name,
      serial: device!.serial,
      rows: shown.map((row) => ({
        employeeId: row.code ?? unknown,
        name: row.kh_name ? `${row.name} (${row.kh_name})` : row.name,
        department: row.department ?? unknown,
        pin: row.pin ?? $ui("No PIN"),
        status: $ui(STATUSES[row.status].label),
      })),
    };
  }
  const logExport = () => void api.post(`${path}/export-log`, { count: shown.length }).catch(() => undefined);
  function exportPdf() {
    if (!exportEmployeeDevicesPDF(exportData())) return toast($ui("Pop-up Blocked"), $ui("Allow pop-ups to print or save the employee device report as PDF."), "warning");
    logExport();
  }
  function exportExcel() {
    try {
      exportEmployeeDevicesXLSX(exportData());
      logExport();
    } catch (error) {
      toast($ui("Export Failed"), error instanceof Error ? error.message : $ui("Could not export Excel file."), "error");
    }
  }

  const link = "min-h-11 px-2 text-sm font-semibold disabled:opacity-40";
  function action(row: EnrollmentRow) {
    let main = null;
    if (row.status === "no_pin") main = <button type="button" disabled={busy} className={`${link} text-primary`} onClick={() => void giveAssignPin(row)}>{$ui("Assign PIN")}</button>;
    if (row.status === "not_added") main = <button type="button" disabled={busy} className={`${link} text-primary`} onClick={() => void add([row])}>{$ui("Add")}</button>;
    if (row.status === "waiting") main = <button type="button" disabled={busy} className={link} onClick={() => void cancel(row)}>{$ui("Cancel request")}</button>;
    if (row.status === "ready" || row.status === "on_device") main = <button type="button" disabled={busy} className={`${link} text-red-700`} onClick={() => void remove([row])}>{$ui("Remove")}</button>;
    if (row.status === "failed") main = <button type="button" disabled={busy} className={`${link} text-primary`} onClick={() => void add([row])}>{$ui("Try again")}</button>;
    return (
      <span className="inline-flex items-center justify-end gap-1">
        {main}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="min-h-11 w-11 rounded-lg" aria-label={$ui("Actions for {{value0}}", { value0: row.name })}><i className="ri-more-line" aria-hidden="true" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => { setEditing(row); setPinText(row.pin ?? ""); }}>{$ui(row.pin ? "Edit Device ID" : "Assign Device ID")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setFingerprint(row)}>{$ui("Register Fingerprint")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    );
  }

  const badge = (row: EnrollmentRow) => {
    const view = STATUSES[row.status];
    let next = row.error ?? $ui(view.next);
    if (row.status === "on_device" && !row.error) next = `${next}. ${$ui("At the machine, open the user list, find PIN {{value0}}, then scan the finger or face.", { value0: row.pin ?? "" })}`;
    return (
      <>
        <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${view.tone}`}>{$ui(view.label)}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{row.active ? next : $ui("Inactive, remove from device")}</span>
      </>
    );
  };
  const who = (row: EnrollmentRow) => (
    <>
      <span className="block font-semibold">{row.name}</span>
      <span className="block text-xs text-muted-foreground">{row.code ?? $ui("Not available")}{row.other_bu ? ` · ${row.other_bu}` : ""}</span>
    </>
  );
  const header = (label: string, key: SortKey) => (
    <th className="px-4 py-1 text-left font-semibold" aria-sort={sort.key === key ? (sort.ascending ? "ascending" : "descending") : undefined}>
      <button type="button" className="flex min-h-11 items-center gap-1" onClick={() => setSort({ key, ascending: sort.key === key ? !sort.ascending : true })}>
        {$ui(label)}<i className="ri-expand-up-down-line text-xs text-muted-foreground" aria-hidden="true" />
      </button>
    </th>
  );
  const empty = (text: string, extra?: React.ReactNode) => <div className="space-y-3 p-10 text-center text-sm"><p>{text}</p>{extra}</div>;

  let body;
  if (!data) {
    body = failed
      ? empty($ui("Could not load terminal data"), <Button type="button" variant="outline" onClick={() => void reload()}>{$ui("Retry")}</Button>)
      : empty($ui("Loading..."));
  } else if (!device) body = empty($ui("No devices yet"), <Link className="font-semibold text-primary underline" to="/terminal/devices">{$ui("Devices")}</Link>);
  else if (!rows.length) body = empty($ui("No active employees in {{value0}}.", { value0: device.bu ?? $ui("Not available") }));
  else if (!shown.length) body = empty($ui("No employees match these filters."), <Button type="button" variant="outline" onClick={() => setSearch("")}>{$ui("Clear filters")}</Button>);
  else {
    body = (
      <>
        <table className="hidden w-full border-collapse text-sm md:table">
          <thead className="bg-muted">
            <tr>{header("Employee", "name")}{header("Department", "department")}{header("Device User ID (PIN)", "pin")}{header("Status", "status")}<th className="px-4 py-1 text-right font-semibold">{$ui("Action")}</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-3">{who(row)}</td>
                <td className="px-4 py-3">{row.department ?? $ui("Not available")}</td>
                <td className="px-4 py-3 font-semibold">{row.pin ?? $ui("No PIN")}</td>
                <td className="px-4 py-3">{badge(row)}</td>
                <td className="px-4 py-3 text-right">{action(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="divide-y divide-border md:hidden">
          {visible.map((row) => (
            <li key={row.id} className="space-y-2 p-4 text-sm">
              {who(row)}
              <p>{row.department ?? $ui("Not available")} · {row.pin ?? $ui("No PIN")}</p>
              <div>{badge(row)}</div>
              <div className="text-right">{action(row)}</div>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="space-y-4 font-sans text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">{$ui("Employee On Devices")}</h1>
          <p className="text-sm text-muted-foreground">{$ui("Choose who can clock in on each machine.")}</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="min-h-11" disabled={!shown.length} onClick={exportPdf}>PDF</Button>
          <Button type="button" variant="outline" className="min-h-11" disabled={!shown.length} onClick={exportExcel}>Excel</Button>
          <Button type="button" variant="outline" className="min-h-11" disabled={!data || busy} onClick={() => void autoAssign()}>{$ui("Auto-Assign PINs")}</Button>
        </div>
      </header>

      {data && <DeviceCards devices={data.devices} selected={data.selected_id ?? ""} onSelect={selectDevice} />}
      {device?.connection_status === "offline" && (
        <p role="status" className={`rounded-lg p-3 text-sm ${DEVICE_TONES.offline}`}>{$ui("{{value0}} is offline. Changes will wait and go to it when it connects again.", { value0: device.name })}</p>
      )}
      {inactive.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <span>{$ui("{{value0}} inactive employees are still on this device.", { value0: inactive.length })}</span>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void remove(inactive.filter((row) => row.status !== "removing"))}>{$ui("Remove all")}</Button>
        </div>
      )}

      <section aria-label={$ui("Employee On Devices")} className="overflow-hidden rounded-xl border border-border bg-card">
        {device && rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 p-4">
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              aria-label={$ui("Name, ID or PIN")} placeholder={$ui("Name, ID or PIN")} className="h-11 min-w-48 flex-1 rounded-lg border border-border bg-card px-3 text-sm" />
            <Button type="button" className="min-h-11" disabled={busy || !addable.length} onClick={() => void addAll()}>{$ui("Add all not added ({{value0}})", { value0: addable.length })}</Button>
          </div>
        )}
        {body}
        {device && rows.length > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-sm text-muted-foreground">
            <span>{$ui("{{value0}} employees in {{value1}}", { value0: rows.filter((row) => row.active && !row.other_bu).length, value1: device.bu ?? $ui("Not available") })}</span>
            {pages > 1 && (
              <span className="flex items-center gap-3">
                <button type="button" className="min-h-11 rounded-lg border border-border px-4 disabled:opacity-40" disabled={current === 1} onClick={() => setPage(current - 1)}>{$ui("Previous")}</button>
                {$ui("{{value0}} of {{value1}}", { value0: current, value1: pages })}
                <button type="button" className="min-h-11 rounded-lg border border-border px-4 disabled:opacity-40" disabled={current === pages} onClick={() => setPage(current + 1)}>{$ui("Next")}</button>
              </span>
            )}
            <span>{$ui("{{value0}} of {{value1}} have a PIN", { value0: rows.filter((row) => row.pin).length, value1: rows.length })}</span>
          </footer>
        )}
      </section>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(undefined); }}>
        <DialogContent className="max-w-sm">
          <DialogTitle>{$ui("Assign Device User ID")}</DialogTitle>
          <DialogDescription>{editing?.name}</DialogDescription>
          <input value={pinText} inputMode="numeric" aria-label={$ui("Device User ID / PIN")} onChange={(event) => setPinText(event.target.value)}
            className="h-11 rounded-lg border border-border bg-card px-3" />
          <Button type="button" className="min-h-11" disabled={busy || !/^\d{1,14}$/.test(pinText.trim())} onClick={() => void savePin()}>{$ui("Save ID")}</Button>
        </DialogContent>
      </Dialog>

      <RegisterFingerprintModal
        isOpen={Boolean(fingerprint)}
        employee={fingerprint ? { id: fingerprint.id, first_name: fingerprint.name, last_name: "", employee_code: fingerprint.code, biometric_user_id: fingerprint.pin } as TerminalEmployee : null}
        devices={allDevices}
        defaultDeviceId={device?.id}
        onClose={() => setFingerprint(undefined)}
        onSuccess={() => void reload()}
      />
    </div>
  );
}
