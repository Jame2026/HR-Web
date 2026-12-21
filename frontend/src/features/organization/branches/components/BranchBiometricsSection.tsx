import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useBiometricDevices } from "../hooks/useBiometricDevices";
import { useWorkSites } from "../hooks/useWorkSites";
import { BiometricDeviceModal } from "./BiometricDeviceModal";

interface BranchBiometricsSectionProps {
  branchId: string;
  branchName?: string;
  canManage: boolean;
}

export const BranchBiometricsSection = memo(function BranchBiometricsSection({
  branchId,
  branchName,
  canManage,
}: BranchBiometricsSectionProps) {
  const $ui = useAppUiText();
  const {
    devices,
    loading,
    modalOpen,
    editingDevice,
    saving,
    testingPing,
    syncingDevice,
    openAddModal,
    openEditModal,
    closeModal,
    handleSaveDevice,
    handleDeleteDevice,
    handleTestPing,
    handleSyncEmployeesToDevice,
  } = useBiometricDevices(branchId);

  const { sites } = useWorkSites(branchId);

  return (
    <div className="p-5 md:pr-14 border-b border-border">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <i className="ri-fingerprint-line" />{$ui("Biometric Machines")}{devices.length > 0 && (
            <span className="bg-primary/10 text-primary text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {devices.length}
            </span>
          )}
        </h3>
        {canManage && (
          <button
            type="button"
            onClick={openAddModal}
            className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
          >
            <i className="ri-add-line" />{$ui("Add Machine")}</button>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground py-2">{$ui("Loading fingerprint machines...")}</p>
      ) : devices.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-border text-center">
          <p className="text-xs text-muted-foreground italic">{$ui("No biometric fingerprint machines registered.")}</p>
          {canManage && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-2 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >{$ui("+ Register ZKTeco Machine (IP / Cloud)")}</button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {devices.map((dev) => {
            const assignedSite = sites.find((s) => s.id === dev.work_location_id);
            const isPinging = testingPing === dev.id;

            return (
              <div
                key={dev.id}
                className="p-3.5 rounded-xl border border-border bg-white hover:border-border transition-all shadow-2xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0">
                      <i className="ri-fingerprint-fill text-sm" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{dev.device_name}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{$ui("SN:")}{" "}{dev.device_serial}</p>
                    </div>
                  </div>

                  <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />{$ui("Online")}</span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-gray-50 flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-muted-foreground font-mono text-[10px]">
                    <i className="ri-router-line text-muted-foreground" />
                    {dev.device_ip ? $ui("{{value0}}:{{value1}}", { value0: (dev.device_ip), value1: (dev.device_port || 4370) }) : $ui("Cloud ADMS Push")}
                    {assignedSite && (
                      <span className="bg-muted text-foreground px-1.5 py-0.5 rounded font-sans text-[10px]">
                        {assignedSite.name}
                      </span>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleSyncEmployeesToDevice(dev)}
                        disabled={syncingDevice === dev.id}
                        title={$ui("Sync branch employees to this machine")}
                        className="px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-50 rounded border border-emerald-200 cursor-pointer disabled:opacity-50 flex items-center gap-1"
                      >
                        <i className={syncingDevice === dev.id ? "ri-loader-4-line animate-spin" : "ri-user-shared-line"} />
                        {syncingDevice === dev.id ? $ui("Syncing...") : $ui("Sync Users")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTestPing(dev)}
                        disabled={isPinging}
                        title={$ui("Test connection")}
                        className="px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-blue-50 rounded border border-blue-100 cursor-pointer disabled:opacity-50"
                      >
                        <i className={isPinging ? "ri-loader-4-line animate-spin mr-1" : "ri-wifi-line mr-1"} />
                        {isPinging ? $ui("Testing...") : $ui("Test")}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(dev)}
                        className="w-6 h-6 flex items-center justify-center text-muted-foreground hover:text-primary rounded cursor-pointer"
                      >
                        <i className="ri-edit-line text-xs" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDevice(dev)}
                        className="w-6 h-6 flex items-center justify-center text-muted-foreground hover:text-rose-600 rounded cursor-pointer"
                      >
                        <i className="ri-delete-bin-line text-xs" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <BiometricDeviceModal
        isOpen={modalOpen}
        editingDevice={editingDevice}
        sites={sites}
        branchName={branchName}
        saving={saving}
        onClose={closeModal}
        onSubmit={handleSaveDevice}
      />
    </div>
  );
});
