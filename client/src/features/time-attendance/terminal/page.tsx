import React, { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useTerminalData } from "./hooks/useTerminalData";
import { TerminalHeader } from "./components/TerminalHeader";
import { TerminalTabsNav } from "./components/TerminalTabsNav";
import { DevicesTab } from "./components/DevicesTab";
import { ClockLocationsTab } from "./components/ClockLocationsTab";
import { EmployeeOnDevicesTab } from "./components/EmployeeOnDevicesTab";
import { DeviceIdentificationsTab } from "./components/DeviceIdentificationsTab";
import { DeviceMigrationTab } from "./components/DeviceMigrationTab";
import { ClockLocationModal } from "./components/ClockLocationModal";
import { BiometricDeviceModal } from "@/features/organization/branches/components/BiometricDeviceModal";
import type { TerminalEmployee, TerminalTab } from "./types";
import type { BiometricDevice } from "@/features/organization/branches/types";

const VALID_TABS: TerminalTab[] = [
  "devices",
  "clock-locations",
  "employee-on-devices",
  "device-identifications",
  "device-migration",
];

const isAtKampongThom = (employee: TerminalEmployee) =>
  (employee.work_locations?.name || employee.site || "").trim().toLocaleLowerCase() === "kampongthom";

export default function TerminalPage() {
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const [searchParams] = useSearchParams();

  const activeTab: TerminalTab = useMemo(() => {
    const raw = paramTab || searchParams.get("tab") || "devices";
    if (VALID_TABS.includes(raw as TerminalTab)) {
      return raw as TerminalTab;
    }
    return "devices";
  }, [paramTab, searchParams]);

  const {
    loading,
    devices,
    locations,
    filteredLocations,
    employees,
    filteredEmployees,
    branches,
    commands,
    migrationLogs,
    selectedBranchId,
    setSelectedBranchId,
    searchTerm,
    setSearchTerm,
    isDeviceModalOpen,
    editingDevice,
    savingDevice,
    isLocationModalOpen,
    editingLocation,
    savingLocation,
    testingPingId,
    syncingDeviceId,
    migrating,
    workSitesForModal,
    openAddDevice,
    openEditDevice,
    closeDeviceModal,
    openAddLocation,
    openEditLocation,
    closeLocationModal,
    handleSaveDevice,
    handleDeleteDevice,
    handleSaveLocation,
    handleDeleteLocation,
    handleTestPing,
    handleSyncEmployeesToDevice,
    handleRemoveEmployeeFromDevice,
    handleAutoAssignPins,
    handleMigrateDevice,
    refreshData,
  } = useTerminalData();

  // Employee On Devices opens at KampongThom, so its badge must show the
  // number of employees assigned to that site rather than every employee.
  const kampongThomEmployeeCount = useMemo(
    () => employees.filter(isAtKampongThom).length,
    [employees]
  );

  // Convert editingDevice to BiometricDevice type for the modal
  const editingDeviceForModal: BiometricDevice | null = useMemo(() => {
    if (!editingDevice) return null;
    return {
      id: editingDevice.id,
      branch_id: editingDevice.branch_id || "",
      work_location_id: editingDevice.work_location_id || undefined,
      device_name: editingDevice.device_name,
      device_serial: editingDevice.device_serial,
      device_ip: editingDevice.device_ip || undefined,
      device_port: editingDevice.device_port || 4370,
      device_model: editingDevice.device_model || undefined,
      status: editingDevice.status,
    };
  }, [editingDevice]);

  return (
    <div className="space-y-4 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto animate-in fade-in duration-200">
      {/* 1. Terminal Navigation Tabs Bar at the top */}
      <TerminalTabsNav
        activeTab={activeTab}
        deviceCount={devices.length}
        locationCount={locations.length}
        employeeCount={kampongThomEmployeeCount}
      />

      {/* 2. Content */}
      {activeTab === "devices" ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-2xs">
          <DevicesTab
            devices={devices}
            commands={commands}
            loading={loading}
            branches={branches}
            selectedBranchId={selectedBranchId}
            setSelectedBranchId={setSelectedBranchId}
            onOpenAddDevice={openAddDevice}
            onOpenEditDevice={openEditDevice}
            onDeleteDevice={handleDeleteDevice}
            onTestPing={handleTestPing}
            onSyncEmployees={handleSyncEmployeesToDevice}
            testingPingId={testingPingId}
            syncingDeviceId={syncingDeviceId}
          />
        </div>
      ) : activeTab === "clock-locations" ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-2xs">
          <ClockLocationsTab
            locations={locations}
            loading={loading}
            branches={branches}
            selectedBranchId={selectedBranchId}
            setSelectedBranchId={setSelectedBranchId}
            onOpenAddLocation={openAddLocation}
            onOpenEditLocation={openEditLocation}
            onDeleteLocation={handleDeleteLocation}
            onRefresh={refreshData}
          />
        </div>
      ) : (
        <>
          <TerminalHeader
            devices={devices}
            locations={locations}
            employees={employees}
            branches={branches}
            selectedBranchId={selectedBranchId}
            setSelectedBranchId={setSelectedBranchId}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            onOpenAddDevice={openAddDevice}
            onRefresh={refreshData}
            loading={loading}
          />

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200/90 dark:border-slate-800 p-4 sm:p-6 shadow-2xs">
            {activeTab === "employee-on-devices" && (
              <EmployeeOnDevicesTab
                employees={filteredEmployees}
                devices={devices}
                loading={loading}
                onSyncEmployees={handleSyncEmployeesToDevice}
                onRemoveEmployee={handleRemoveEmployeeFromDevice}
                onAutoAssignPins={handleAutoAssignPins}
                syncingDeviceId={syncingDeviceId}
              />
            )}
            {activeTab === "device-identifications" && (
              <DeviceIdentificationsTab
                employees={filteredEmployees}
                loading={loading}
                onRefresh={refreshData}
              />
            )}
            {activeTab === "device-migration" && (
              <DeviceMigrationTab
                devices={devices}
                migrationLogs={migrationLogs}
                migrating={migrating}
                onMigrate={handleMigrateDevice}
              />
            )}
          </div>
        </>
      )}

      {/* Device Registration & Edit Modal */}
      <BiometricDeviceModal
        isOpen={isDeviceModalOpen}
        editingDevice={editingDeviceForModal}
        sites={workSitesForModal}
        branchName={
          selectedBranchId !== "all"
            ? branches.find((b) => b.id === selectedBranchId)?.name
            : undefined
        }
        saving={savingDevice}
        onClose={closeDeviceModal}
        onSubmit={handleSaveDevice}
      />

      {/* Clock Location Modal */}
      <ClockLocationModal
        isOpen={isLocationModalOpen}
        editingLocation={editingLocation}
        branches={branches}
        defaultBranchId={selectedBranchId}
        saving={savingLocation}
        onClose={closeLocationModal}
        onSubmit={handleSaveLocation}
      />
    </div>
  );
}
