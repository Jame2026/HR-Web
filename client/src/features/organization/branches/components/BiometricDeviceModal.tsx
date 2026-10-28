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
    toast("Copied", "ZKTeco Cloud Server address copied to clipboard", "success");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.device_name.trim() || !form.device_serial.trim()) {
      toast("Required fields", "Please enter device name and serial number.", "error");
      return;
    }
    onSubmit({ ...form, device_ip: connectionType === "cloud" ? "" : form.device_ip });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl w-full max-w-lg my-8 sm:my-0 max-h-[calc(100vh-4rem)] flex flex-col shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between p-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#253C7D]/10 text-[#253C7D] flex items-center justify-center">
              <i className="ri-fingerprint-line text-lg" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-gray-900">
                {editingDevice ? "Edit Connected Device" : "Connect Fingerprint Machine"}
              </h2>
              <p className="text-[11px] text-gray-400">Set up a terminal for {branchName || "this business unit"}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
          >
            <i className="ri-close-line text-gray-500" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Device Name & Serial */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Device Name *</label>
              <input
                type="text"
                required
                value={form.device_name}
                onChange={(e) => setForm({ ...form, device_name: e.target.value })}
                placeholder="e.g. Kampong Thom Scanner"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#253C7D]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Device Serial (SN) *</label>
              <input
                type="text"
                required
                value={form.device_serial}
                onChange={(e) => setForm({ ...form, device_serial: e.target.value })}
                placeholder="e.g. BKT98327401"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#253C7D]"
              />
            </div>
          </div>

          {/* Assigned Branch Site */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-1">Assigned BU Site</label>
            <select
              value={form.work_location_id}
              onChange={(e) => setForm({ ...form, work_location_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#253C7D] cursor-pointer"
            >
              <option value="">{branchName || "Main BU Location"}</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <label className="mb-2 block text-[11px] font-semibold text-gray-700">Connection method</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setConnectionType("cloud")} className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${connectionType === "cloud" ? "border-[#253C7D] bg-[#253C7D]/5 ring-1 ring-[#253C7D]/10" : "border-gray-200 hover:border-gray-300"}`}>
                <span className="flex items-center gap-2 text-xs font-bold text-slate-800"><i className="ri-cloud-line text-base text-[#253C7D]" /> Cloud ADMS / Push</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-slate-500">Recommended for devices at any BU or remote site.</span>
              </button>
              <button type="button" onClick={() => setConnectionType("local")} className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${connectionType === "local" ? "border-[#253C7D] bg-[#253C7D]/5 ring-1 ring-[#253C7D]/10" : "border-gray-200 hover:border-gray-300"}`}>
                <span className="flex items-center gap-2 text-xs font-bold text-slate-800"><i className="ri-router-line text-base text-[#253C7D]" /> Local network</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-slate-500">Use the device IP when it is reachable from this network.</span>
              </button>
            </div>
          </div>

          {connectionType === "local" && (
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Device IP address</label>
                <input type="text" value={form.device_ip} onChange={(e) => setForm({ ...form, device_ip: e.target.value })} placeholder="e.g. 192.168.1.201" className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#253C7D]" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">TCP port</label>
                <input type="number" value={form.device_port} onChange={(e) => setForm({ ...form, device_port: e.target.value })} placeholder="4370" className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#253C7D]" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-1">Hardware Model / Brand</label>
            <input
              type="text"
              value={form.device_model}
              onChange={(e) => setForm({ ...form, device_model: e.target.value })}
              placeholder="e.g. ZKTeco K40 / SilkBio"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#253C7D]"
            />
          </div>

          {connectionType === "cloud" && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                <i className="ri-cloud-line text-[#253C7D]" /> Remote Cloud Server (ADMS / Push)
              </p>
              <button
                type="button"
                onClick={handleCopyCloudIp}
                className="text-[10px] font-bold text-[#253C7D] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-file-copy-line" /> Copy Address
              </button>
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              In ZKTeco Menu: <strong>Comm. ➔ Cloud Server (or ADMS)</strong>:
              <br />• <strong>Server Address</strong>: <code className="text-slate-800 font-bold">{cloudServerIp}</code>
              <br />• <strong>Server Port</strong>: <code className="text-slate-800 font-bold">{cloudServerPort}</code>
              <br />• <strong>Enable Domain Name</strong>: <span className="text-emerald-700 font-semibold">ON</span>
              <br />• <strong>Enable Proxy</strong>: <span className="text-slate-700 font-semibold">OFF</span>
            </p>
            <div className="bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-[10px] text-slate-700 font-mono select-all flex justify-between items-center">
              <span>https://{cloudServerIp}:{cloudServerPort}/iclock/cdata</span>
              <span className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-bold">HTTPS Port 443</span>
            </div>
          </div>
          )}
        </div>

        <div className="flex gap-2.5 p-5 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 border border-gray-200 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-2 bg-[#253C7D] text-white text-xs font-semibold rounded-lg hover:bg-[#1F336A] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving..." : editingDevice ? "Save Changes" : "Connect Device"}
          </button>
        </div>
      </form>
    </div>
  );
});
