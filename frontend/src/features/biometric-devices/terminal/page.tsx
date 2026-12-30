import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useTerminalData } from "./hooks/useTerminalData";
import { DevicesTab } from "./components/DevicesTab";
import { ClockLocationsPage } from "./clock-locations/ClockLocationsPage";
import { EmployeeOnDevicesTab } from "./components/EmployeeOnDevicesTab";
import { DeviceMigrationTab } from "./components/DeviceMigrationTab";
import { BiometricDeviceModal } from "@/features/organization";
import type { TerminalTab } from "./types";
import type { BiometricDevice } from "@/features/organization";
import { usePermissions } from "@/features/auth";
import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";

const VALID_TABS: TerminalTab[] = ["devices", "clock-locations", "employee-on-devices", "device-migration"];

export default function TerminalPage() {
  const $ui = useAppUiText();
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const [searchParams] = useSearchParams();
  const { can } = usePermissions();

  const allowedTabs = useMemo(
    () => VALID_TABS.filter((t) => can(`terminal-${t}`) || can("terminal")),
    [can]
  );

  const activeTab: TerminalTab = useMemo(() => {
    const raw = (paramTab || searchParams.get("tab") || "") as TerminalTab;
    if (allowedTabs.includes(raw)) return raw;
    return allowedTabs[0] || "devices";
  }, [paramTab, searchParams, allowedTabs]);

  const {
    loading, devices, locations, employees, branches,
    commands, selectedBranchId, isDeviceModalOpen, assignmentOnly, editingDevice, savingDevice,
    testingPingId,
    syncingDeviceId, workSitesForModal, openAddDevice, openEditDevice,
    closeDeviceModal,
    handleSaveDevice, handleDeleteDevice,
    handleTogglePower, handleTestPing, handleSyncEmployeesToDevice,
    handleAutoAssignPins, refreshData, refreshQuietly, failed, savedDeviceId,
  } = useTerminalData();

  const editingDeviceForModal = useMemo(() => {
    if (!editingDevice) return null;
    return {
      id: editingDevice.id, branch_id: editingDevice.branch_id || "",
      work_location_id: editingDevice.work_location_id || null, device_name: editingDevice.device_name,
      device_serial: editingDevice.device_serial, device_ip: editingDevice.device_ip || null,
      device_port: editingDevice.device_port || 4370, device_model: editingDevice.device_model || null,
      status: (editingDevice.status as any) || "online", firmware_version: null,
      user_count: 0, fingerprint_count: 0, log_count: 0, last_sync_at: null,
      created_at: new Date().toISOString(),
    } as BiometricDevice;
  }, [editingDevice]);

  if (allowedTabs.length === 0) {
    return (
      <div className="min-h-[350px] flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-12 h-12 bg-red-50 dark:bg-red-950/40 rounded-xl flex items-center justify-center mx-auto mb-3">
            <i className="ri-lock-line text-2xl text-red-500" />
          </div>
          <h2 className="text-base font-bold text-foreground">{$ui("Access Denied")}</h2>
          <p className="text-xs text-muted-foreground mt-1">{$ui("You do not have permission to access Terminal features.")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-sans space-y-4">
      {activeTab === "devices" ? (
        <RequestSettingsProvider module="devices">
          <DevicesTab
            devices={devices} locations={locations} employees={employees} commands={commands} loading={loading} branches={branches}
            failed={failed} focusId={savedDeviceId} onRetry={refreshData} onRefresh={refreshQuietly}
            onOpenAddDevice={openAddDevice} onOpenEditDevice={openEditDevice} onDeleteDevice={handleDeleteDevice}
            onTestPing={handleTestPing} onSyncEmployees={handleSyncEmployeesToDevice} onTogglePower={handleTogglePower}
            testingPingId={testingPingId} syncingDeviceId={syncingDeviceId}
          />
        </RequestSettingsProvider>
      ) : activeTab === "clock-locations" ? (
        <RequestSettingsProvider module="clock-locations">
          <ClockLocationsPage />
        </RequestSettingsProvider>
      ) : activeTab === "device-migration" ? (
        <div className="bg-white rounded-xl border border-border p-3 sm:p-4 shadow-2xs">
          <DeviceMigrationTab devices={devices} />
        </div>
      ) : (
        <EmployeeOnDevicesTab devices={devices} onAutoAssignPins={handleAutoAssignPins} />
      )}

      <BiometricDeviceModal
        assignmentOnly={assignmentOnly}
        isOpen={isDeviceModalOpen} editingDevice={editingDeviceForModal} sites={workSitesForModal}
        branches={branches} defaultBranchId={selectedBranchId === "all" ? "" : selectedBranchId}
        saving={savingDevice} onClose={closeDeviceModal} onSubmit={handleSaveDevice}
      />
    </div>
  );
}
