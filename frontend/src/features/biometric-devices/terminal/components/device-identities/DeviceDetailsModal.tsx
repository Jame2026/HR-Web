import { toast } from "@/components/Toast";
import type { DeviceIdentification } from "./types";
import { formatRequestDate } from "./types";

interface DeviceDetailsModalProps {
  device: DeviceIdentification | null;
  onClose: () => void;
  onApprove: (device: DeviceIdentification) => void;
  onReject: (device: DeviceIdentification) => void;
}

export function DeviceDetailsModal({
  device,
  onClose,
  onApprove,
  onReject,
}: DeviceDetailsModalProps) {
  if (!device) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xl max-w-md w-full p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-[#1976D2] dark:text-sky-300 flex items-center justify-center">
              <i className="ri-smartphone-line text-lg" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">Device Details</h4>
              <p className="text-[11px] text-gray-400">Mobile attendance device registry record</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-gray-500">Status</span>
            <span
              className={`px-2.5 py-0.5 rounded text-[11px] font-medium text-white ${
                device.status === "Approved"
                  ? "bg-[#26C6DA]"
                  : device.status === "Rejected"
                  ? "bg-[#EF5350]"
                  : "bg-[#42A5F5]"
              }`}
            >
              {device.status}
            </span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-gray-500">User Name</span>
            <span className="font-semibold text-gray-900 dark:text-white">{device.user_name}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-gray-500">Phone Name</span>
            <span className="font-semibold text-gray-900 dark:text-white">{device.phone_name}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-gray-500">Site Name</span>
            <span className="font-medium text-gray-800 dark:text-slate-200">{device.site_name}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-gray-500">Manufacturer</span>
            <span className="font-medium text-gray-800 dark:text-slate-200">{device.manufacturer}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-gray-500">OS & Model</span>
            <span className="font-medium text-gray-800 dark:text-slate-200">
              {device.os} • {device.model_info}
            </span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-gray-500">Request Date</span>
            <span className="font-medium text-gray-800 dark:text-slate-200">{formatRequestDate(device.request_date)}</span>
          </div>

          <div className="py-1">
            <span className="text-gray-500 block mb-1">Device Registry UUID</span>
            <div className="p-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded font-mono text-[11px] text-gray-800 dark:text-slate-200 break-all select-all flex items-center justify-between">
              <span>{device.device_uuid}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(device.device_uuid);
                  toast("Copied", "Device UUID copied to clipboard", "success");
                }}
                className="p-1 text-gray-400 hover:text-[#1976D2] cursor-pointer"
                title="Copy UUID"
              >
                <i className="ri-file-copy-line text-xs" />
              </button>
            </div>
            <p className="mt-1 text-[10px] text-gray-400">Registry identifier only; this record does not verify the phone’s hardware.</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            {device.status !== "Approved" && (
              <button
                type="button"
                onClick={() => onApprove(device)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs cursor-pointer"
              >
                Approve Device
              </button>
            )}
            {device.status !== "Rejected" && (
              <button
                type="button"
                onClick={() => onReject(device)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-2xs cursor-pointer"
              >
                Reject Device
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

