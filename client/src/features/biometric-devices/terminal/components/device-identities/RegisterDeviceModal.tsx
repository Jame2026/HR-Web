import React, { useState } from "react";
import type { TerminalEmployee } from "../../types";
import type { DeviceIdentification } from "./types";

interface RegisterDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: TerminalEmployee[];
  onRegister: (device: DeviceIdentification) => Promise<boolean>;
}

export function RegisterDeviceModal({
  isOpen,
  onClose,
  employees,
  onRegister,
}: RegisterDeviceModalProps) {
  const [selectedEmpId, setSelectedEmpId] = useState(employees[0]?.id || "");
  const [phoneName, setPhoneName] = useState("");
  const [manufacturer, setManufacturer] = useState("Apple");
  const [os, setOs] = useState<"iOS" | "Android">("iOS");
  const [modelInfo, setModelInfo] = useState("");
  const [deviceUuid, setDeviceUuid] = useState(() => crypto.randomUUID().toUpperCase());
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((e) => e.id === selectedEmpId);
    if (!emp) return;

    const fullName = `${emp.last_name || ""} ${emp.first_name || ""}`.trim() || emp.first_name;
    const siteName = emp.work_locations?.name || emp.site || emp.branches?.name || "Main Site";
    const d = new Date();
    const dateStr = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

    setSaving(true);
    try {
      const registered = await onRegister({
        id: "",
        employee_id: emp.id,
        user_name: fullName,
        phone_name: phoneName || `${manufacturer} Device`,
        device_uuid: deviceUuid,
        site_name: siteName,
        manufacturer,
        os,
        model_info: modelInfo || (os === "iOS" ? "iOS 17.2" : "Android 14"),
        request_date: dateStr,
        status: "Pending",
      });
      if (registered) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xl max-w-md w-full p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
          <div>
            <h4 className="text-sm font-bold text-gray-900 dark:text-white">Register Staff Device</h4>
            <p className="text-[11px] text-gray-400">Register a mobile attendance device for review</p>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-gray-700 dark:text-slate-300 mb-1">Select Staff Member</label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-white cursor-pointer"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.last_name} {emp.first_name} ({emp.site || "HQ"})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-gray-700 dark:text-slate-300 mb-1">Phone Model / Name</label>
              <input
                type="text"
                value={phoneName}
                onChange={(e) => setPhoneName(e.target.value)}
                placeholder="e.g. iPhone 15 Pro, Galaxy S23"
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 dark:text-slate-300 mb-1">Manufacturer</label>
              <select
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs cursor-pointer"
              >
                <option value="Apple">Apple</option>
                <option value="Samsung">Samsung</option>
                <option value="Vivo">Vivo</option>
                <option value="OPPO">OPPO</option>
                <option value="Xiaomi">Xiaomi</option>
                <option value="OnePlus">OnePlus</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-gray-700 dark:text-slate-300 mb-1">Operating System</label>
              <select
                value={os}
                onChange={(e) => setOs(e.target.value as "iOS" | "Android")}
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs cursor-pointer"
              >
                <option value="iOS">iOS</option>
                <option value="Android">Android</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-gray-700 dark:text-slate-300 mb-1">OS / Build Version</label>
              <input
                type="text"
                value={modelInfo}
                onChange={(e) => setModelInfo(e.target.value)}
                placeholder="e.g. iOS 17.2, SM-A546E (14)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-gray-700 dark:text-slate-300">Device Registry UUID</label>
              <button
                type="button"
                onClick={() => setDeviceUuid(crypto.randomUUID().toUpperCase())}
                className="text-[10px] text-[#1976D2] hover:underline cursor-pointer"
              >
                Regenerate
              </button>
            </div>
            <input
              type="text"
              value={deviceUuid}
              onChange={(e) => setDeviceUuid(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 font-mono text-[11px]"
            />
            <p className="mt-1 text-[10px] text-gray-400">Registry identifier for this record; it does not verify a phone’s hardware.</p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-gray-600 dark:text-slate-300 hover:bg-gray-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1976D2] hover:bg-[#1565C0] rounded-lg shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              {saving ? "Saving..." : "Register for Approval"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

