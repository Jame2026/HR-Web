import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import type { TerminalEmployee } from "../types";
import { useDeviceIdentities } from "./device-identities/useDeviceIdentities";
import { DeviceIdentitiesFilterBar } from "./device-identities/DeviceIdentitiesFilterBar";
import { DeviceIdentitiesTable } from "./device-identities/DeviceIdentitiesTable";
import { DeviceDetailsModal } from "./device-identities/DeviceDetailsModal";
import { RegisterDeviceModal } from "./device-identities/RegisterDeviceModal";

interface DeviceIdentificationsTabProps {
  employees?: TerminalEmployee[];
  onRefresh?: () => void;
}

export function DeviceIdentificationsTab({
  employees = [],
  onRefresh,
}: DeviceIdentificationsTabProps) {
  const $ui = useAppUiText();
  const {
    loading: hookLoading,
    deviceList,
    filteredDevices,
    uniqueSites,
    searchInput,
    setSearchInput,
    statusFilter,
    setStatusFilter,
    siteFilter,
    setSiteFilter,
    handleSort,
    handleApprove,
    handleReject,
    handleRegisterDevice,
    viewingDevice,
    setViewingDevice,
  } = useDeviceIdentities(employees, onRefresh);

  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  return (
    <div className="space-y-3 font-sans text-foreground">
      {/* 1. Tab title bar matching Screenshot 1 */}
      <div className="flex items-center justify-between border-b border-border pb-0">
        <div className="inline-block border-b-2 border-[#1976D2] pb-2 text-sm sm:text-[15px] font-semibold text-foreground select-none">{$ui("Device Identifications")}</div>

        {/* Top right quick add device button */}
        <button
          type="button"
          onClick={() => setIsRegisterModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1976D2] hover:bg-[#1565C0] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer transition-colors mb-1.5"
        >
          <i className="ri-add-line text-sm font-bold" />
          <span>{$ui("Register Device")}</span>
        </button>
      </div>

      {/* 2. Top Filter Bar */}
      <DeviceIdentitiesFilterBar
        searchInput={searchInput}
        setSearchInput={setSearchInput}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        siteFilter={siteFilter}
        setSiteFilter={setSiteFilter}
        uniqueSites={uniqueSites}
      />

      {/* 3. Main Data Table with Option A empty state */}
      <DeviceIdentitiesTable
        devices={filteredDevices}
        loading={hookLoading}
        onSort={handleSort}
        onView={(device) => setViewingDevice(device)}
        onApprove={handleApprove}
        onReject={handleReject}
        onOpenRegister={() => setIsRegisterModalOpen(true)}
      />

      {/* 4. Footer info */}
      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border select-none">
        <span>
          {hookLoading ? (
            <span className="inline-flex items-center gap-2 align-middle" aria-label={$ui("Loading device identity counts")}>
              <span className="h-3 w-8 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              <span>{$ui("of")}</span>
              <span className="h-3 w-8 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              <span>{$ui("device identities")}</span>
            </span>
          ) : (
            <>{$ui("Showing")}{" "}<strong className="text-foreground">{filteredDevices.length}</strong>{" "}{$ui("of")}{" "}
              <strong className="text-foreground">{deviceList.length}</strong>{" "}{$ui("device identities")}</>
          )}
        </span>
        <div className="flex items-center gap-3">
          {hookLoading ? (
            <span className="h-3 w-44 animate-pulse rounded bg-slate-200 dark:bg-slate-700" aria-label={$ui("Loading device identity status counts")} />
          ) : <>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#26C6DA]" />{$ui("Approved:")}{" "}{deviceList.filter((d) => d.status === "Approved").length}</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#42A5F5]" />{$ui("Pending:")}{" "}{deviceList.filter((d) => d.status === "Pending").length}</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#EF5350]" />{$ui("Rejected:")}{" "}{deviceList.filter((d) => d.status === "Rejected").length}</span>
          </>}
        </div>
      </div>

      {/* 5. View Details Modal */}
      <DeviceDetailsModal
        device={viewingDevice}
        onClose={() => setViewingDevice(null)}
        onApprove={handleApprove}
        onReject={handleReject}
      />

      {/* 6. Manual Register Device Modal */}
      <RegisterDeviceModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        employees={employees}
        onRegister={handleRegisterDevice}
      />
    </div>
  );
}
