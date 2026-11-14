import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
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
  const $ui = useAppUiText();
  if (!device) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl border border-border shadow-xl max-w-md w-full p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-[#1976D2] dark:text-sky-300 flex items-center justify-center">
              <i className="ri-smartphone-line text-lg" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-foreground">{$ui("Device Details")}</h4>
              <p className="text-[11px] text-muted-foreground">{$ui("Mobile attendance device registry record")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-foreground rounded-md hover:bg-accent cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-muted-foreground">{$ui("Status")}</span>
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
            <span className="text-muted-foreground">{$ui("User Name")}</span>
            <span className="font-semibold text-foreground">{device.user_name}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-muted-foreground">{$ui("Phone Name")}</span>
            <span className="font-semibold text-foreground">{device.phone_name}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-muted-foreground">{$ui("Site Name")}</span>
            <span className="font-medium text-foreground">{device.site_name}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-muted-foreground">{$ui("Manufacturer")}</span>
            <span className="font-medium text-foreground">{device.manufacturer}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-muted-foreground">{$ui("OS & Model")}</span>
            <span className="font-medium text-foreground">
              {device.os} • {device.model_info}
            </span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-gray-50 dark:border-slate-800">
            <span className="text-muted-foreground">{$ui("Request Date")}</span>
            <span className="font-medium text-foreground">{$ui(formatRequestDate(device.request_date))}</span>
          </div>

          <div className="py-1">
            <span className="text-muted-foreground block mb-1">{$ui("Device Registry UUID")}</span>
            <div className="p-2 bg-muted border border-border rounded font-mono text-[11px] text-foreground break-all select-all flex items-center justify-between">
              <span>{device.device_uuid}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(device.device_uuid);
                  toast(appUiText("Copied"), appUiText("Device UUID copied to clipboard"), "success");
                }}
                className="p-1 text-muted-foreground hover:text-[#1976D2] cursor-pointer"
                title={$ui("Copy UUID")}
              >
                <i className="ri-file-copy-line text-xs" />
              </button>
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">{$ui("Registry identifier only; this record does not verify the phone’s hardware.")}</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
          <div className="flex items-center gap-2">
            {device.status !== "Approved" && (
              <button
                type="button"
                onClick={() => onApprove(device)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs cursor-pointer"
              >{$ui("Approve Device")}</button>
            )}
            {device.status !== "Rejected" && (
              <button
                type="button"
                onClick={() => onReject(device)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-2xs cursor-pointer"
              >{$ui("Reject Device")}</button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs text-foreground hover:bg-accent rounded-lg border border-border cursor-pointer"
          >{$ui("Close")}</button>
        </div>
      </div>
    </div>
  );
}

