import React, { useState, useEffect } from "react";
import { toast } from "@/components/Toast";
import type { TerminalDevice, TerminalEmployee } from "../types";
import { api } from "@/shared/lib/apiClient";

interface RegisterFingerprintModalProps {
  isOpen: boolean;
  employee: TerminalEmployee | null;
  devices: TerminalDevice[];
  defaultDeviceId?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

type FingerStatus = "none" | "scanning" | "registered";

interface FingerConfig {
  id: number;
  name: string;
  hand: "left" | "right";
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
}

const FINGERS: FingerConfig[] = [
  // Left Hand (Little to Thumb)
  { id: 4, name: "Left Little", hand: "left", cx: 62, cy: 175, w: 32, h: 75, angle: -42 },
  { id: 3, name: "Left Ring", hand: "left", cx: 100, cy: 135, w: 33, h: 96, angle: -20 },
  { id: 2, name: "Left Middle", hand: "left", cx: 150, cy: 110, w: 36, h: 116, angle: -3 },
  { id: 1, name: "Left Index", hand: "left", cx: 200, cy: 138, w: 34, h: 96, angle: 18 },
  { id: 0, name: "Left Thumb", hand: "left", cx: 242, cy: 195, w: 34, h: 70, angle: 42 },

  // Right Hand (Thumb to Little)
  { id: 5, name: "Right Thumb", hand: "right", cx: 298, cy: 195, w: 34, h: 70, angle: -42 },
  { id: 6, name: "Right Index", hand: "right", cx: 340, cy: 138, w: 34, h: 96, angle: -18 },
  { id: 7, name: "Right Middle", hand: "right", cx: 390, cy: 110, w: 36, h: 116, angle: 3 },
  { id: 8, name: "Right Ring", hand: "right", cx: 440, cy: 135, w: 33, h: 96, angle: 20 },
  { id: 9, name: "Right Little", hand: "right", cx: 478, cy: 175, w: 32, h: 75, angle: 42 },
];

export function RegisterFingerprintModal({
  isOpen,
  employee,
  devices,
  defaultDeviceId,
  onClose,
  onSuccess,
}: RegisterFingerprintModalProps) {
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  // Track status for each finger: 0 to 9
  const [fingerStates, setFingerStates] = useState<Record<number, FingerStatus>>({});
  const [activeFingerId, setActiveFingerId] = useState<number | null>(6); // Default Right Index
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const initialDevId = defaultDeviceId || devices[0]?.id || "";
      setSelectedDeviceId(initialDevId);
      // Default right index finger as scanning
      setFingerStates({ 6: "scanning" });
      setActiveFingerId(6);
    }
  }, [isOpen, defaultDeviceId, devices]);

  if (!isOpen || !employee) return null;

  const empName = [employee.first_name, employee.last_name].filter(Boolean).join(" ") || employee.email || "Employee";
  const empCode = employee.employee_code || (employee.biometric_user_id ? String(employee.biometric_user_id) : "95");

  const handleFingerClick = (finger: FingerConfig) => {
    setActiveFingerId(finger.id);
    setFingerStates((prev) => {
      const current = prev[finger.id] || "none";
      const next: FingerStatus = current === "none" ? "scanning" : current === "scanning" ? "registered" : "none";
      return { ...prev, [finger.id]: next };
    });
  };

  const handleDone = async () => {
    if (!selectedDeviceId) {
      toast("Select Device", "Please select a terminal device first", "warning");
      return;
    }

    const targetDev = devices.find((d) => d.id === selectedDeviceId);
    if (!targetDev) {
      toast("Error", "Selected terminal was not found", "error");
      return;
    }

    setSaving(true);
    try {
      const selectedFingers = Object.entries(fingerStates).filter(
        ([, status]) => status === "scanning" || status === "registered"
      );

      const targetPin = employee.biometric_user_id ? String(employee.biometric_user_id) : employee.employee_code || "1";
      const fidToEnroll = activeFingerId ?? (selectedFingers[0] ? Number(selectedFingers[0][0]) : 6);

      // Queue command to biometric_device_commands if device serial exists
      if (targetDev.device_serial) {
        const cleanName = empName.replace(/[\t\r\n]/g, " ").trim();
        await api.post("/terminal/commands", { commands: [
          {
            device_serial: targetDev.device_serial,
            command: `DATA UPDATE USERINFO PIN=${targetPin}\tName=${cleanName}\tPri=0\tPasswd=\tCard=\tGrp=1`,
          },
          {
            device_serial: targetDev.device_serial,
            command: `ENROLL_FP PIN=${targetPin}&FID=${fidToEnroll}&RETRY=3`,
          },
        ] });
      }

      toast(
        "Fingerprint Registered",
        `Enrolled fingerprint for ${empName} (PIN ${targetPin}) on ${targetDev.device_name}`,
        "success"
      );

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register fingerprint";
      toast("Registration Failed", msg, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-slate-800 shadow-2xl max-w-xl w-full overflow-hidden text-gray-800 dark:text-slate-100 font-sans">
        {/* Header */}
        <div className="px-6 pt-5 pb-3 border-b border-gray-200 dark:border-slate-800">
          <h2 className="text-base font-semibold tracking-wide text-[#1976D2] dark:text-sky-400 uppercase">
            Register Fingerprint
          </h2>
        </div>

        {/* Form Details */}
        <div className="px-6 py-4 space-y-3.5 text-xs">
          {/* Employee Name */}
          <div className="grid grid-cols-3 items-center gap-4">
            <label className="text-xs text-gray-700 dark:text-slate-300">Employee Name</label>
            <div className="col-span-2">
              <input
                type="text"
                readOnly
                value={empName}
                className="w-full px-3 py-1.5 text-xs text-gray-700 dark:text-slate-200 bg-[#EEF2F6] dark:bg-slate-800/80 border border-gray-300 dark:border-slate-700 rounded focus:outline-none"
              />
            </div>
          </div>

          {/* Employee Code */}
          <div className="grid grid-cols-3 items-center gap-4">
            <label className="text-xs text-gray-700 dark:text-slate-300">Employee Code</label>
            <div className="col-span-2">
              <input
                type="text"
                readOnly
                value={empCode}
                className="w-full px-3 py-1.5 text-xs text-gray-700 dark:text-slate-200 bg-[#EEF2F6] dark:bg-slate-800/80 border border-gray-300 dark:border-slate-700 rounded focus:outline-none"
              />
            </div>
          </div>

          {/* Device Name */}
          <div className="grid grid-cols-3 items-center gap-4">
            <label className="text-xs text-gray-700 dark:text-slate-300">
              Device Name <span className="text-red-500">*</span>
            </label>
            <div className="col-span-2">
              <select
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs text-gray-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#1976D2] cursor-pointer"
              >
                <option value="">Select</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.device_name} {d.device_ip ? `(${d.device_ip})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-slate-800" />

        {/* Place Your Finger instruction */}
        <div className="px-6 pt-4 pb-2">
          <h3 className="text-xs font-bold text-[#1976D2] dark:text-sky-400 uppercase tracking-wide">
            Place Your Finger
          </h3>
          <p className="text-xs font-semibold text-gray-800 dark:text-slate-100 mt-0.5">
            Lift and rest your finger on the fingerprint machine three times repeatedly
          </p>
        </div>

        {/* Interactive Hands Graphic */}
        <div className="px-6 py-2 flex flex-col items-center">
          <svg
            viewBox="0 0 540 370"
            className="w-full max-w-[420px] h-auto select-none"
            style={{ maxHeight: "290px" }}
          >
            {/* Left Palm Circle */}
            <circle
              cx={150}
              cy={255}
              r={78}
              fill="white"
              className="fill-white dark:fill-slate-900 stroke-gray-700 dark:stroke-slate-500"
              strokeWidth="2"
            />
            <text
              x={150}
              y={266}
              textAnchor="middle"
              className="text-3xl font-semibold fill-gray-800 dark:fill-slate-100"
              fontSize="34"
              fontWeight="600"
            >
              Left
            </text>

            {/* Right Palm Circle */}
            <circle
              cx={390}
              cy={255}
              r={78}
              fill="white"
              className="fill-white dark:fill-slate-900 stroke-gray-700 dark:stroke-slate-500"
              strokeWidth="2"
            />
            <text
              x={390}
              y={266}
              textAnchor="middle"
              className="text-3xl font-semibold fill-gray-800 dark:fill-slate-100"
              fontSize="34"
              fontWeight="600"
            >
              Right
            </text>

            {/* Fingers */}
            {FINGERS.map((finger) => {
              const status = fingerStates[finger.id] || "none";
              const isScanning = status === "scanning";
              const isRegistered = status === "registered";

              const fillColor = isScanning
                ? "#2196F3"
                : isRegistered
                ? "#26A69A"
                : "white";

              const strokeColor = isScanning
                ? "#1976D2"
                : isRegistered
                ? "#00897B"
                : "#4B5563";

              return (
                <g
                  key={finger.id}
                  onClick={() => handleFingerClick(finger)}
                  className="cursor-pointer transition-transform hover:opacity-90"
                >
                  <title>{finger.name}: Click to change status</title>
                  <rect
                    x={finger.cx - finger.w / 2}
                    y={finger.cy - finger.h / 2}
                    width={finger.w}
                    height={finger.h}
                    rx={finger.w / 2}
                    ry={finger.w / 2}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth="2"
                    transform={`rotate(${finger.angle}, ${finger.cx}, ${finger.cy})`}
                    className="transition-colors duration-150"
                  />
                </g>
              );
            })}
          </svg>

          {/* Legend */}
          <div className="flex items-center justify-center gap-5 mt-2 text-[11px] text-gray-700 dark:text-slate-300">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-xs border border-gray-700 dark:border-slate-400 bg-white dark:bg-slate-900 inline-block" />
              <span>No Fingerprint</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-xs bg-[#2196F3] border border-[#1976D2] inline-block" />
              <span>Scanning Fingerprint</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-xs bg-[#26A69A] border border-[#00897B] inline-block" />
              <span>Has Fingerprint</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-gray-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={handleDone}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#2196F3] hover:bg-[#1E88E5] text-white text-xs font-medium rounded shadow-xs cursor-pointer transition-colors disabled:opacity-60"
          >
            <i className="ri-save-3-line text-xs" />
            <span>{saving ? "Saving..." : "Done"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 text-xs font-medium rounded shadow-2xs cursor-pointer transition-colors"
          >
            <i className="ri-close-line text-xs" />
            <span>Cancel</span>
          </button>
        </div>
      </div>
    </div>
  );
}

