import { useUiText } from "@/hooks/useUiText";
import { uiText } from "@/i18n/ui-text";
import { useState, type FormEvent } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import type { TerminalDevice } from "../types";
import { MigrationRunList } from "./device-migration/MigrationRunList";
import { useMigrationRuns } from "./device-migration/useMigrationRuns";

const SELECT_CLASS = "w-full rounded border border-input bg-white px-3 py-1.5 text-xs text-foreground focus:outline-none focus:border-[#2196F3]";

function DeviceSelect({ label, value, devices, onChange }: Readonly<{
  label: string; value: string; devices: TerminalDevice[]; onChange: (id: string) => void;
}>) {
  const $ui = useUiText();
  return (
    <label className="block space-y-1 text-xs text-foreground">
      <span>{label}<span className="text-red-500">*</span></span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={SELECT_CLASS}>
        <option value="">{$ui("Select")}</option>
        {devices.map((device) => (
          <option key={device.id} value={device.id}>{device.device_name} ({device.device_serial})</option>
        ))}
      </select>
    </label>
  );
}

export function DeviceMigrationTab({ devices }: Readonly<{ devices: TerminalDevice[] }>) {
  const $ui = useUiText();
  const [sourceDeviceId, setSourceDeviceId] = useState("");
  const [targetDeviceId, setTargetDeviceId] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);
  const { runs, failed, reload } = useMigrationRuns();
  const ready = Boolean(sourceDeviceId && targetDeviceId && sourceDeviceId !== targetDeviceId && agreed);

  const start = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || starting) return;
    setStarting(true);
    try {
      const result = await api.post<{ employees: number; unmatched: number }>(
        "/attendance/terminal/migrate", { sourceDeviceId, targetDeviceId },
      );
      toast(
        uiText("Migration Started"),
        uiText("{{value0}} employees queued, {{value1}} device users not matched.", { value0: result.employees, value1: result.unmatched }),
        "success",
      );
      setAgreed(false);
      await reload();
    } catch (error) {
      toast(uiText("Migration Failed"), error instanceof Error ? error.message : uiText("Migration Failed"), "error");
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-4 font-sans text-foreground">
      <h2 className="text-xl font-normal tracking-tight">{$ui("Device Migration")}</h2>
      <form onSubmit={start} className="max-w-md space-y-4 rounded-lg border border-border bg-white p-6">
        <DeviceSelect label={$ui("Source Device")} value={sourceDeviceId} devices={devices} onChange={setSourceDeviceId} />
        <DeviceSelect
          label={$ui("Target Device")} value={targetDeviceId}
          devices={devices.filter((device) => device.id !== sourceDeviceId)} onChange={setTargetDeviceId}
        />
        <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-0.5" />
          <span>{$ui("Users and fingerprints will be copied to the target device and may replace the same user ID there. The source device is not changed.")}</span>
        </label>
        <button
          type="submit" disabled={!ready || starting}
          className="rounded bg-[#1976D2] px-7 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {starting ? $ui("Processing...") : $ui("Go")}
        </button>
      </form>
      <MigrationRunList runs={runs} failed={failed} onChanged={reload} />
    </div>
  );
}
