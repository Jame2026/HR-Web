import React, { useState } from "react";
import { toast } from "@/components/Toast";
import type { TerminalDevice, MigrationLog } from "../types";
import { DeviceMigrationNewFields } from "./device-migration/DeviceMigrationNewFields";

interface DeviceMigrationTabProps {
  devices: TerminalDevice[];
  migrationLogs?: MigrationLog[];
  migrating?: boolean;
  onMigrate?: (payload: {
    sourceDeviceId: string;
    targetDeviceId: string;
    deleteFromSource: boolean;
  }) => void;
}

export function DeviceMigrationTab({
  devices,
  migrating = false,
  onMigrate,
}: DeviceMigrationTabProps) {
  const [deviceMode, setDeviceMode] = useState<"existing" | "new">("existing");
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [ipAddress, setIpAddress] = useState<string>("");
  const [tcpPort, setTcpPort] = useState<string>("4370");
  const [machineId, setMachineId] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [agreed, setAgreed] = useState<boolean>(false);

  const selectedDevice = devices.find((d) => d.id === selectedDeviceId);
  const currentIp = deviceMode === "existing" ? selectedDevice?.device_ip || "" : ipAddress;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      toast("Confirmation Required", "Please check the agreement box before proceeding.", "warning");
      return;
    }
    if (deviceMode === "existing" && !selectedDeviceId) {
      toast("Selection Required", "Please select an existing device.", "warning");
      return;
    }
    if (deviceMode === "new" && (!ipAddress.trim() || !tcpPort.trim())) {
      toast("Fields Required", "Please fill in IP Address and TCP Port.", "warning");
      return;
    }

    if (onMigrate && selectedDeviceId) {
      onMigrate({
        sourceDeviceId: selectedDeviceId,
        targetDeviceId: selectedDeviceId,
        deleteFromSource: false,
      });
    } else {
      toast("Migration Started", "Connecting to device and synchronizing fingerprint templates...", "success");
    }
  };

  return (
    <div className="space-y-4 font-sans text-slate-700 dark:text-slate-200">
      <div className="pb-1">
        <h2 className="text-xl font-normal text-slate-700 dark:text-slate-100 tracking-tight">
          Device Migration
        </h2>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-slate-800 p-6 sm:p-8">
        <h3 className="text-xs font-bold text-[#1976D2] tracking-wider uppercase mb-6 pb-2 border-b border-gray-100 dark:border-slate-800">
          DEVICE INFO
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4 max-w-2xl">
          {/* Select Device Radio */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
            <label className="text-xs text-gray-700 dark:text-slate-300 w-32 shrink-0 sm:text-right">
              Select Device
            </label>
            <div className="flex items-center gap-6 text-xs text-gray-700 dark:text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="radio"
                  name="deviceMode"
                  value="existing"
                  checked={deviceMode === "existing"}
                  onChange={() => setDeviceMode("existing")}
                  className="accent-[#1976D2] w-3.5 h-3.5 cursor-pointer"
                />
                <span>Existing Device</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="radio"
                  name="deviceMode"
                  value="new"
                  checked={deviceMode === "new"}
                  onChange={() => setDeviceMode("new")}
                  className="accent-[#1976D2] w-3.5 h-3.5 cursor-pointer"
                />
                <span>New Device</span>
              </label>
            </div>
          </div>

          {/* Existing Device Name */}
          {deviceMode === "existing" && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
              <label className="text-xs text-gray-700 dark:text-slate-300 w-32 shrink-0 sm:text-right">
                Device Name <span className="text-red-500">*</span>
              </label>
              <div className="w-full max-w-md">
                <select
                  value={selectedDeviceId}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-gray-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-gray-700 dark:text-white focus:outline-none focus:border-[#2196F3] cursor-pointer"
                >
                  <option value="">Select</option>
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.device_name} ({d.device_serial})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* IP Address */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
            <label className="text-xs text-gray-700 dark:text-slate-300 w-32 shrink-0 sm:text-right">
              IP Address {deviceMode === "new" && <span className="text-red-500">*</span>}
            </label>
            <div className="w-full max-w-md">
              <input
                type="text"
                readOnly={deviceMode === "existing"}
                value={currentIp}
                onChange={(e) => setIpAddress(e.target.value)}
                placeholder="IP Address"
                className={`w-full px-3 py-1.5 text-xs border border-gray-300 dark:border-slate-700 rounded ${
                  deviceMode === "existing"
                    ? "bg-[#F1F3F6] dark:bg-slate-800/80 text-gray-500 dark:text-slate-400 cursor-not-allowed"
                    : "bg-white dark:bg-slate-800 text-gray-700 dark:text-white focus:outline-none focus:border-[#2196F3]"
                }`}
              />
            </div>
          </div>

          {/* New Device Fields */}
          {deviceMode === "new" && (
            <DeviceMigrationNewFields
              tcpPort={tcpPort}
              setTcpPort={setTcpPort}
              machineId={machineId}
              setMachineId={setMachineId}
              password={password}
              setPassword={setPassword}
            />
          )}

          {/* Agreement Checkbox */}
          <div className="flex flex-col sm:flex-row items-start gap-2 sm:gap-6 pt-1">
            <div className="w-32 shrink-0 hidden sm:block" />
            <div className="flex items-start gap-2.5 max-w-md">
              <input
                type="checkbox"
                id="migrationAgree"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 rounded border-gray-300 text-[#1976D2] focus:ring-0 w-3.5 h-3.5 cursor-pointer"
              />
              <label htmlFor="migrationAgree" className="text-xs text-gray-600 dark:text-slate-400 leading-relaxed cursor-pointer select-none">
                By clicking Go, you agree and understand that employees&apos; all existing fingerprint templates, enroll Id, device authroziations stored in the system will be deleted and replaced by those from the device.
              </label>
            </div>
          </div>

          {/* Go Button */}
          <div className="flex items-center gap-3 pt-2">
            <div className="w-32 shrink-0 hidden sm:block" />
            <button
              type="submit"
              disabled={migrating}
              className="px-7 py-1.5 bg-[#54B4EB] hover:bg-[#3FA2DE] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer disabled:opacity-50 transition-colors"
            >
              {migrating ? "Processing..." : "Go"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
