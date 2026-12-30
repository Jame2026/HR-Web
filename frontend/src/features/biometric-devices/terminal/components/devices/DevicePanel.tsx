import { useEffect, useState } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { TerminalDevice } from "../../types";
import { formatWhen, STATUS_VIEW, statusOf, type DeviceKind } from "./deviceView";

export interface DeviceActions {
  onEdit: (device: TerminalDevice, mode?: "edit" | "assign") => void;
  onDelete: (device: TerminalDevice) => void;
  onTestPing: (device: TerminalDevice) => void;
  onSync: (device: TerminalDevice) => void;
  onTogglePower: (device: TerminalDevice) => void;
}

interface Props extends DeviceActions {
  device: TerminalDevice;
  kind: DeviceKind;
  users: number;
  syncing: boolean;
  testing: boolean;
}

function ServerAddress() {
  const $ui = useAppUiText();
  const [server, setServer] = useState<{ host: string; port: number }>();
  useEffect(() => {
    let current = true;
    api.get<{ host: string; port: number }>("/terminal/form-options")
      .then((data) => { if (current) setServer(data); })
      .catch(() => undefined);
    return () => { current = false; };
  }, []);
  if (!server) return null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(server!.host);
      toast($ui("Success"), $ui("Address copied"), "success");
    } catch {
      toast($ui("Error"), $ui("Could not copy. Select the address and copy it."), "error");
    }
  }
  return (
    <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
      <p className="select-all break-all font-mono">{server.host}</p>
      <p className="text-muted-foreground">{$ui("Server Port")}: {server.port}</p>
      <button type="button" className="min-h-11 rounded-lg border border-primary px-4 text-sm font-semibold text-primary" onClick={() => void copy()}>{$ui("Copy Address")}</button>
    </div>
  );
}

export function DevicePanel({ device, kind, users, syncing, testing, onEdit, onDelete, onTestPing, onSync, onTogglePower }: Readonly<Props>) {
  const $ui = useAppUiText();
  const status = statusOf(device);
  const view = STATUS_VIEW[status];
  const unknown = $ui("Not available");
  const local = Boolean(device.device_ip);
  const kindLabel = kind ? $ui(kind === "face" ? "Face" : "Fingerprint") : unknown;
  const facts: [string, string | number][] = [
    ["Business unit", device.branches?.name ?? unknown],
    ["Site", device.work_locations?.name ?? $ui("Main BU Location")],
    ["Model", device.device_model || unknown],
    ["Type", kindLabel],
    ["Connection", local ? $ui("Local network") : $ui("Cloud ADMS / Push")],
    ...(local ? [["Device IP", device.device_ip!] as [string, string]] : []),
    ["Last contact", device.last_sync_at ? formatWhen(device.last_sync_at) : unknown],
    ["Last sync", device.last_answer_at ? formatWhen(device.last_answer_at) : unknown],
    ["Employees on it", users],
    ["Clock-ins today", device.clock_ins_today ?? unknown],
  ];
  const off = status === "off";

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <i className={`${kind === "face" ? "ri-user-smile-line" : "ri-fingerprint-line"} text-2xl`} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-semibold">{device.device_name}</h2>
          <p className="break-all text-sm text-muted-foreground">{device.device_serial}</p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${view.tone}`}>{$ui(view.label)}</span>
      </div>
      {view.help && <p className={`rounded-lg p-3 text-sm ${view.tone}`}>{$ui(view.help)}</p>}
      <dl className="divide-y divide-border border-y border-border">
        {facts.map(([name, value]) => (
          <div key={name} className="flex items-center justify-between gap-3 py-3 text-sm">
            <dt className="text-muted-foreground">{$ui(name)}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {status === "waiting" && !local && <ServerAddress />}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={off || syncing} onClick={() => onSync(device)}
          className="min-h-11 flex-1 whitespace-nowrap rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {$ui(syncing ? "Syncing..." : "Sync now")}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={$ui("Actions")} className="min-h-11 w-11 rounded-lg border border-border"><i className="ri-more-line" aria-hidden="true" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => onEdit(device)}>{$ui("Edit")}</DropdownMenuItem>
            <DropdownMenuItem className={off ? "" : "text-rose-600 focus:text-rose-600"} onSelect={() => onTogglePower(device)}>{$ui(off ? "Turn on" : "Turn off")}</DropdownMenuItem>
            <DropdownMenuItem disabled={testing} onSelect={() => onTestPing(device)}>{$ui(testing ? "Testing..." : "Test Connection")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onEdit(device, "assign")}>{$ui("Assign BU")}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-rose-600 focus:text-rose-600" onSelect={() => onDelete(device)}>{$ui("Delete Device")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
