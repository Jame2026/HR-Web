import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { memo, useState, useEffect } from "react";
import { toast } from "@/components/Toast";
import type { BiometricDevice, BiometricDeviceFormState, WorkSite } from "../types";

interface BiometricDeviceModalProps {
  isOpen: boolean;
  editingDevice: BiometricDevice | null;
  sites: WorkSite[];
  branchName?: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (form: BiometricDeviceFormState) => void;
}

export const BiometricDeviceModal = memo(function BiometricDeviceModal({
  isOpen,
  editingDevice,
  sites,
  branchName,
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

  const cloudServerIp = "hrsystem.opssolution.tech";
  const cloudServerPort = "443";

  useEffect(() => {
    if (editingDevice) {
      setConnectionType(editingDevice.device_ip ? "local" : "cloud");
      setForm({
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
        work_location_id: sites[0]?.id || "",
      });
    }
  }, [editingDevice, isOpen, sites]);

  const handleCopyCloudIp = () => {
    navigator.clipboard.writeText(cloudServerIp);
    toast(appUiText("Copied"), appUiText("ZKTeco Cloud Server address copied to clipboard"), "success");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.device_name.trim() || !form.device_serial.trim()) {
      toast(appUiText("Required fields"), appUiText("Please enter device name and serial number."), "error");
      return;
    }
    onSubmit({ ...form, device_ip: connectionType === "cloud" ? "" : form.device_ip });
  };

  if (!isOpen) return null;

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
                {editingDevice ? $ui("Edit Connected Device") : $ui("Connect Fingerprint Machine")}
              </h2>
              <p className="text-[11px] text-muted-foreground">{$ui("Set up a terminal for")}{" "}{branchName || $ui("this business unit")}</p>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          </div>

          {/* Assigned Branch Site */}
          <div>
            <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Assigned BU Site")}</label>
            <select
              value={form.work_location_id}
              onChange={(e) => setForm({ ...form, work_location_id: e.target.value })}
              className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="">{branchName || $ui("Main BU Location")}</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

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
