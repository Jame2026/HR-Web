import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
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
      <div className="bg-white rounded-xl border border-border shadow-xl max-w-md w-full p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div>
            <h4 className="text-sm font-bold text-foreground">{$ui("Register Staff Device")}</h4>
            <p className="text-[11px] text-muted-foreground">{$ui("Register a mobile attendance device for review")}</p>
          </div>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-foreground mb-1">{$ui("Select Staff Member")}</label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-input bg-white text-xs text-foreground cursor-pointer"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.last_name} {emp.first_name} ({emp.site || $ui("HQ")})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-foreground mb-1">{$ui("Phone Model / Name")}</label>
              <input
                type="text"
                value={phoneName}
                onChange={(e) => setPhoneName(e.target.value)}
                placeholder={$ui("e.g. iPhone 15 Pro, Galaxy S23")}
                className="w-full px-2.5 py-1.5 rounded-lg border border-input bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">{$ui("Manufacturer")}</label>
              <select
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-input bg-white text-xs cursor-pointer"
              >
                <option value="Apple">{$ui("Apple")}</option>
                <option value="Samsung">{$ui("Samsung")}</option>
                <option value="Vivo">{$ui("Vivo")}</option>
                <option value="OPPO">{$ui("OPPO")}</option>
                <option value="Xiaomi">{$ui("Xiaomi")}</option>
                <option value="OnePlus">{$ui("OnePlus")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-foreground mb-1">{$ui("Operating System")}</label>
              <select
                value={os}
                onChange={(e) => setOs(e.target.value as "iOS" | "Android")}
                className="w-full px-2.5 py-1.5 rounded-lg border border-input bg-white text-xs cursor-pointer"
              >
                <option value="iOS">{$ui("iOS")}</option>
                <option value="Android">{$ui("Android")}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">{$ui("OS / Build Version")}</label>
              <input
                type="text"
                value={modelInfo}
                onChange={(e) => setModelInfo(e.target.value)}
                placeholder={$ui("e.g. iOS 17.2, SM-A546E (14)")}
                className="w-full px-2.5 py-1.5 rounded-lg border border-input bg-white text-xs"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-foreground">{$ui("Device Registry UUID")}</label>
              <button
                type="button"
                onClick={() => setDeviceUuid(crypto.randomUUID().toUpperCase())}
                className="text-[10px] text-[#1976D2] hover:underline cursor-pointer"
              >{$ui("Regenerate")}</button>
            </div>
            <input
              type="text"
              value={deviceUuid}
              onChange={(e) => setDeviceUuid(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-input bg-muted font-mono text-[11px]"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">{$ui("Registry identifier for this record; it does not verify a phone’s hardware.")}</p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-foreground hover:bg-accent rounded-lg cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1976D2] hover:bg-[#1565C0] rounded-lg shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              {saving ? $ui("Saving...") : $ui("Register for Approval")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

