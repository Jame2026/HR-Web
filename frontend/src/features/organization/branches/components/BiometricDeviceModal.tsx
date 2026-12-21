import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { memo, useState, useEffect } from "react";
import { toast } from "@/components/Toast";
import type { BiometricDevice, BiometricDeviceFormState, WorkSite } from "../types";

interface BiometricDeviceModalProps {
  isOpen: boolean;
  assignmentOnly?: boolean;
  editingDevice: BiometricDevice | null;
  sites: WorkSite[];
  branchName?: string;
  branches?: ReadonlyArray<{ id: string; name: string }>;
  defaultBranchId?: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (form: BiometricDeviceFormState) => void;
}

export const BiometricDeviceModal = memo(function BiometricDeviceModal({
  isOpen,
  assignmentOnly = false,
  editingDevice,
  sites,
  branchName,
  branches,
  defaultBranchId = "",
  saving,
  onClose,
  onSubmit,
}: BiometricDeviceModalProps) {
  const $ui = useAppUiText();
  const [connectionType, setConnectionType] = useState<"cloud" | "local">("cloud");
  const [form, setForm] = useState<BiometricDeviceFormState>({
    device_name: "",
    device_serial: "",
    device_ip: "",
    device_port: "4370",
    device_model: "ZKTeco K40 / SilkBio",
    work_location_id: "",
  });

  const branchNames = new Map(branches?.map(branch => [branch.id, branch.name]));
  const availableSites = branches
    ? sites.filter(site => branchNames.has(site.branch_id) && (!form.branch_id || site.branch_id === form.branch_id))
    : sites;
  const selectedBranchName = branchNames.get(form.branch_id ?? "");
  const cloudServerIp = "hrsystem.opssolution.tech";
  const cloudServerPort = "443";

  useEffect(() => {
    if (editingDevice) {
      setConnectionType(editingDevice.device_ip ? "local" : "cloud");
      setForm({
        branch_id: sites.find(site => site.id === editingDevice.work_location_id)?.branch_id || editingDevice.branch_id || "",
        device_name: editingDevice.device_name || "",
        device_serial: editingDevice.device_serial || "",
        device_ip: editingDevice.device_ip || "192.168.1.201",
        device_port: String(editingDevice.device_port || 4370),
        device_model: editingDevice.device_model || "ZKTeco K40 / SilkBio",
        work_location_id: editingDevice.work_location_id || "",
      });
    } else {
      setConnectionType("cloud");
      setForm({
        device_name: "",
        device_serial: "",
        device_ip: "",
        device_port: "4370",
        device_model: "ZKTeco K40 / SilkBio",
        branch_id: defaultBranchId,
        work_location_id: branches ? "" : sites[0]?.id || "",
      });
    }
  }, [editingDevice, isOpen, sites, branches, defaultBranchId]);

  const handleCopyCloudIp = () => {
    navigator.clipboard.writeText(cloudServerIp);
    toast(appUiText("Copied"), appUiText("ZKTeco Cloud Server address copied to clipboard"), "success");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentOnly && (!form.device_name.trim() || !form.device_serial.trim())) {
      toast(appUiText("Required fields"), appUiText("Please enter device name and serial number."), "error");
      return;
    }
    onSubmit({ ...form, device_ip: connectionType === "cloud" ? "" : form.device_ip });
  };

  if (!isOpen) return null;
  const deviceTitle = editingDevice ? $ui("Edit Connected Device") : $ui("Connect Fingerprint Machine");

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl w-full max-w-lg my-8 sm:my-0 max-h-[calc(100vh-4rem)] flex flex-col shadow-2xl border border-border animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between p-5 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <i className="ri-fingerprint-line text-lg" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-foreground">
                {assignmentOnly ? $ui("Assign BU") : deviceTitle}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {assignmentOnly ? editingDevice?.device_name : `${$ui("Set up a terminal for")} ${branchName || selectedBranchName || $ui("this business unit")}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-accent transition-colors cursor-pointer shrink-0"
          >
            <i className="ri-close-line text-muted-foreground" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Device Name & Serial */}
          <fieldset disabled={assignmentOnly} className={assignmentOnly ? "hidden" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
            <div>
              <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Device Name *")}</label>
              <input
                type="text"
                required
                value={form.device_name}
                onChange={(e) => setForm({ ...form, device_name: e.target.value })}
                placeholder={$ui("e.g. Kampong Thom Scanner")}
                className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Device Serial (SN) *")}</label>
              <input
                type="text"
                required
                value={form.device_serial}
                onChange={(e) => setForm({ ...form, device_serial: e.target.value })}
                placeholder={$ui("e.g. BKT98327401")}
                className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:outline-none focus:border-primary"
              />
            </div>
          </fieldset>

          {branches && (
            <label className="block text-[11px] font-semibold text-foreground">
              {$ui("Business Unit")} *
              <select
                required
                value={form.branch_id ?? ""}
                onChange={e => setForm({ ...form, branch_id: e.target.value, work_location_id: "" })}
                className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-xs font-normal focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="">{$ui("Select Business Unit")}</option>
                {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </label>
          )}

          <div>
            <label htmlFor="device-site" className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Assigned BU Site")}</label>
            <select
              id="device-site"
              value={form.work_location_id}
              onChange={(e) => {
                const site = availableSites.find(item => item.id === e.target.value);
                setForm({ ...form, work_location_id: e.target.value, branch_id: site?.branch_id || form.branch_id });
              }}
              className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="">{branchName || $ui("Main BU Location")}</option>
              {availableSites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}{branches && !form.branch_id ? ` — ${branchNames.get(s.branch_id)}` : ""}</option>
              ))}
            </select>
          </div>

          <fieldset disabled={assignmentOnly} className={assignmentOnly ? "hidden" : "min-w-0 space-y-4"}>
          <div className="border-t border-border pt-4">
            <label className="mb-2 block text-[11px] font-semibold text-foreground">{$ui("Connection method")}</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setConnectionType("cloud")} className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${connectionType === "cloud" ? "border-primary bg-primary/5 ring-1 ring-primary/10" : "border-border hover:border-input"}`}>
                <span className="flex items-center gap-2 text-xs font-bold text-foreground"><i className="ri-cloud-line text-base text-primary" />{" "}{$ui("Cloud ADMS / Push")}</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">{$ui("Recommended for devices at any BU or remote site.")}</span>
              </button>
              <button type="button" onClick={() => setConnectionType("local")} className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${connectionType === "local" ? "border-primary bg-primary/5 ring-1 ring-primary/10" : "border-border hover:border-input"}`}>
                <span className="flex items-center gap-2 text-xs font-bold text-foreground"><i className="ri-router-line text-base text-primary" />{" "}{$ui("Local network")}</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">{$ui("Use the device IP when it is reachable from this network.")}</span>
              </button>
            </div>
          </div>

          {connectionType === "local" && (
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-muted p-3">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Device IP address")}</label>
                <input type="text" value={form.device_ip} onChange={(e) => setForm({ ...form, device_ip: e.target.value })} placeholder="e.g. 192.168.1.201" className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("TCP port")}</label>
                <input type="number" value={form.device_port} onChange={(e) => setForm({ ...form, device_port: e.target.value })} placeholder="4370" className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:outline-none focus:border-primary" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Hardware Model / Brand")}</label>
            <input
              type="text"
              value={form.device_model}
              onChange={(e) => setForm({ ...form, device_model: e.target.value })}
              placeholder={$ui("e.g. ZKTeco K40 / SilkBio")}
              className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:outline-none focus:border-primary"
            />
          </div>

          {connectionType === "cloud" && (
          <div className="bg-muted border border-border rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                <i className="ri-cloud-line text-primary" />{$ui("Remote Cloud Server (ADMS / Push)")}</p>
              <button
                type="button"
                onClick={handleCopyCloudIp}
                className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-file-copy-line" />{$ui("Copy Address")}</button>
            </div>
            <p className="text-[10px] text-muted-foreground leading-relaxed">{$ui("In ZKTeco Menu:")}<strong>{$ui("Comm. ➔ Cloud Server (or ADMS)")}</strong>:
              <br />• <strong>{$ui("Server Address")}</strong>: <code className="text-foreground font-bold">{cloudServerIp}</code>
              <br />• <strong>{$ui("Server Port")}</strong>: <code className="text-foreground font-bold">{cloudServerPort}</code>
              <br />• <strong>{$ui("Enable Domain Name")}</strong>: <span className="text-emerald-700 font-semibold">{$ui("ON")}</span>
              <br />• <strong>{$ui("Enable Proxy")}</strong>: <span className="text-foreground font-semibold">{$ui("OFF")}</span>
            </p>
            <div className="bg-white px-2.5 py-1.5 rounded-lg border border-border text-[10px] text-foreground font-mono select-all flex justify-between items-center">
              <span>https://{cloudServerIp}:{cloudServerPort}/iclock/cdata</span>
              <span className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-bold">{$ui("HTTPS Port 443")}</span>
            </div>
          </div>
          )}
          </fieldset>
        </div>

        <div className="flex gap-2.5 p-5 border-t border-border shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 border border-border text-foreground text-xs font-semibold rounded-lg hover:bg-accent transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-lg hover:bg-[#1F336A] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? $ui("Saving...") : editingDevice ? $ui("Save Changes") : $ui("Connect Device")}
          </button>
        </div>
      </form>
    </div>
  );
});
