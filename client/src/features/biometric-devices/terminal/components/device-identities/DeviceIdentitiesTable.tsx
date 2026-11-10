import { useState, useEffect, useRef } from "react";
import type { DeviceIdentification, SortField } from "./types";
import { formatRequestDate } from "./types";

interface DeviceIdentitiesTableProps {
  devices: DeviceIdentification[];
  loading?: boolean;
  onSort: (field: SortField) => void;
  onView: (device: DeviceIdentification) => void;
  onApprove: (device: DeviceIdentification) => void;
  onReject: (device: DeviceIdentification) => void;
  onOpenRegister?: () => void;
}

export function DeviceIdentitiesTable({
  devices,
  loading,
  onSort,
  onView,
  onApprove,
  onReject,
  onOpenRegister,
}: DeviceIdentitiesTableProps) {
  const [openRowActionId, setOpenRowActionId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setOpenRowActionId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="overflow-x-auto border-t border-gray-200/80 dark:border-slate-800 pt-1">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-gray-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-semibold select-none">
            <th className="py-2.5 px-3 w-12 font-semibold">No.</th>
            <th onClick={() => onSort("user_name")} className="py-2.5 px-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50">
              <div className="flex items-center gap-1.5"><span>User Name</span><i className="ri-expand-up-down-line text-gray-300 text-xs" /></div>
            </th>
            <th onClick={() => onSort("phone_name")} className="py-2.5 px-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50">
              <div className="flex items-center gap-1.5"><span>Phone Name</span><i className="ri-expand-up-down-line text-gray-300 text-xs" /></div>
            </th>
            <th onClick={() => onSort("site_name")} className="py-2.5 px-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50">
              <div className="flex items-center gap-1.5"><span>Site Name</span><i className="ri-expand-up-down-line text-gray-300 text-xs" /></div>
            </th>
            <th onClick={() => onSort("manufacturer")} className="py-2.5 px-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50">
              <div className="flex items-center gap-1.5"><span>Manufacturer</span><i className="ri-expand-up-down-line text-gray-300 text-xs" /></div>
            </th>
            <th onClick={() => onSort("request_date")} className="py-2.5 px-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50">
              <div className="flex items-center gap-1.5"><span>Request Date</span><i className="ri-expand-up-down-line text-gray-300 text-xs" /></div>
            </th>
            <th onClick={() => onSort("status")} className="py-2.5 px-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50">
              <div className="flex items-center gap-1.5"><span>Status</span><i className="ri-expand-up-down-line text-gray-300 text-xs" /></div>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60" ref={actionMenuRef} aria-busy={loading}>
          {loading ? (
            Array.from({ length: 6 }, (_, row) => (
              <tr key={`device-skeleton-${row}`} className="animate-pulse">
                <td className="py-3 px-3"><div className="h-3 w-5 rounded bg-slate-200 dark:bg-slate-700" /></td>
                <td className="py-3 px-3"><div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-700" /><div className="mt-2 h-2.5 w-20 rounded bg-slate-100 dark:bg-slate-800" /></td>
                <td className="py-3 px-3"><div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-700" /><div className="mt-2 h-2.5 w-40 rounded bg-slate-100 dark:bg-slate-800" /></td>
                <td className="py-3 px-3"><div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-700" /></td>
                <td className="py-3 px-3"><div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-700" /><div className="mt-2 h-4 w-24 rounded bg-slate-100 dark:bg-slate-800" /></td>
                <td className="py-3 px-3"><div className="h-3.5 w-16 rounded bg-slate-200 dark:bg-slate-700" /></td>
                <td className="py-3 px-3"><div className="h-6 w-20 rounded bg-slate-200 dark:bg-slate-700" /></td>
              </tr>
            ))
          ) : devices.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 px-4 text-center">
                <div className="flex flex-col items-center justify-center max-w-md mx-auto space-y-2">
                  <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-slate-800 text-[#1976D2] dark:text-sky-300 flex items-center justify-center">
                    <i className="ri-smartphone-line text-2xl" />
                  </div>
                  <h4 className="text-sm font-semibold text-gray-800 dark:text-white">
                    No pending or approved device registration requests
                  </h4>
                  <p className="text-xs text-gray-500 dark:text-slate-400">
                    When staff submit a device registration request from the mobile attendance app, it will appear here for identification and approval.
                  </p>
                  {onOpenRegister && (
                    <button
                      type="button"
                      onClick={onOpenRegister}
                      className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1976D2] hover:bg-[#1565C0] text-white text-xs font-semibold rounded-md shadow-xs cursor-pointer transition-colors"
                    >
                      <i className="ri-add-line text-sm font-bold" />
                      <span>Manually Register Device</span>
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ) : (
            devices.map((device, index) => {
              const isMenuOpen = openRowActionId === device.id;
              return (
                <tr key={device.id} className="hover:bg-gray-50/60 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-2 px-3 text-slate-700 dark:text-slate-300 font-normal">{index + 1}</td>
                  <td className="py-2 px-3 font-normal text-slate-800 dark:text-slate-100">{device.user_name}</td>
                  <td className="py-2 px-3">
                    <div className="font-normal text-slate-800 dark:text-slate-100">{device.phone_name}</div>
                    <div className="mt-0.5">
                      <span className="inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-600 dark:text-slate-300 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded select-all">
                        {device.device_uuid}
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-3 text-slate-700 dark:text-slate-300 font-normal">{device.site_name}</td>
                  <td className="py-2 px-3">
                    <div className="font-normal text-slate-800 dark:text-slate-100">{device.manufacturer}</div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="inline-block px-1.5 py-0.2 text-[10px] text-slate-600 dark:text-slate-300 bg-gray-100 dark:bg-slate-800 rounded border border-gray-200 dark:border-slate-700">
                        {device.os}
                      </span>
                      <span className="inline-block px-1.5 py-0.2 text-[10px] text-slate-600 dark:text-slate-300 bg-gray-100 dark:bg-slate-800 rounded border border-gray-200 dark:border-slate-700">
                        {device.model_info}
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-3 text-slate-600 dark:text-slate-400 font-normal whitespace-nowrap">{formatRequestDate(device.request_date)}</td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-3">
                      <span className={`inline-block px-3 py-1 text-white text-[11px] font-normal rounded select-none min-w-[70px] text-center shadow-2xs ${
                        device.status === "Approved" ? "bg-[#26C6DA]" : device.status === "Rejected" ? "bg-[#EF5350]" : "bg-[#42A5F5]"
                      }`}>
                        {device.status}
                      </span>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenRowActionId((prev) => (prev === device.id ? null : device.id))}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs transition-colors cursor-pointer select-none ${
                            isMenuOpen
                              ? "bg-[#1976D2] text-white shadow-2xs"
                              : "border border-[#1976D2] text-[#1976D2] hover:bg-blue-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900"
                          }`}
                        >
                          <i className="ri-settings-4-fill text-xs" />
                          <i className="ri-arrow-down-s-line text-xs" />
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                            <button
                              type="button"
                              onClick={() => { setOpenRowActionId(null); onView(device); }}
                              className="w-full text-left px-3.5 py-2 text-xs text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                            >
                              <i className="ri-eye-line text-sm text-gray-400" />
                              <span>View this device</span>
                            </button>
                            {device.status !== "Rejected" && (
                              <button
                                type="button"
                                onClick={() => { setOpenRowActionId(null); onReject(device); }}
                                className="w-full text-left px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer"
                              >
                                <i className="ri-close-circle-line text-sm text-rose-500" />
                                <span>Reject this device</span>
                              </button>
                            )}
                            {device.status !== "Approved" && (
                              <button
                                type="button"
                                onClick={() => { setOpenRowActionId(null); onApprove(device); }}
                                className="w-full text-left px-3.5 py-2 text-xs text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 flex items-center gap-2 cursor-pointer"
                              >
                                <i className="ri-checkbox-circle-line text-sm text-emerald-500" />
                                <span>Approve this device</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
