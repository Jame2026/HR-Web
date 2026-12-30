import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import type {
  TerminalDevice,
  ClockLocation,
  TerminalEmployee,
  BiometricDeviceCommand,
} from "../types";
import type { BiometricDeviceFormState, WorkSite } from "@/features/organization";
import type { ClockLocationFormState } from "../components/clockLocationFormState";

export function useTerminalData() {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [savedDeviceId, setSavedDeviceId] = useState<string>();
  const [devices, setDevices] = useState<TerminalDevice[]>([]);
  const [locations, setLocations] = useState<ClockLocation[]>([]);
  const [employees, setEmployees] = useState<TerminalEmployee[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [commands, setCommands] = useState<BiometricDeviceCommand[]>([]);

  const [selectedBranchId, setSelectedBranchId] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Modals & action states
  const [deviceMode, setDeviceMode] = useState<"edit" | "assign" | null>(null);
  const [editingDevice, setEditingDevice] = useState<TerminalDevice | null>(null);
  const [savingDevice, setSavingDevice] = useState(false);
  const [testingPingId, setTestingPingId] = useState<string | null>(null);
  const [syncingDeviceId, setSyncingDeviceId] = useState<string | null>(null);

  // 1. Fetch all terminal data
  const fetchData = useCallback(async (quiet?: boolean) => {
    // A background refresh keeps what is on screen and stays silent if it fails.
    if (quiet !== true) setLoading(true);
    try {
      // One scoped read: the server applies the terminal module and the caller's branch.
      const overview = await api.get<{
        devices: TerminalDevice[];
        locations: ClockLocation[];
        employees: TerminalEmployee[];
        branches: { id: string; name: string }[];
        commands: BiometricDeviceCommand[];
      }>("/attendance/terminal/dashboard");
      const { devices: devData, locations: locData, employees: empData, branches: brData, commands: cmdData } = overview;

      setDevices(devData);
      setBranches(brData);

      const brList = (brData || []) as { id: string; name: string }[];
      const locList = (locData || []) as ClockLocation[];

      const enrichedEmployees = (empData as unknown as TerminalEmployee[]).map((emp) => {
        const matchedBranch =
          emp.branches || (emp.branch_id ? brList.find((b) => b.id === emp.branch_id) : null);
        const matchedLocation =
          emp.work_locations ||
          (emp.default_work_location_id
            ? locList.find((l) => l.id === emp.default_work_location_id)
            : null) ||
          (emp.site ? locList.find((l) => l.name?.toLowerCase() === emp.site?.toLowerCase()) : null);
        return {
          ...emp,
          branches: matchedBranch ? { id: matchedBranch.id, name: matchedBranch.name } : null,
          work_locations: matchedLocation ? { id: matchedLocation.id, name: matchedLocation.name } : null,
        };
      });
      setEmployees(enrichedEmployees);

      // Calculate connected devices count & assigned employees per location
      const devList = (devData || []) as TerminalDevice[];
      const empList = (empData || []) as unknown as TerminalEmployee[];
      const enrichedLocations = (locData as ClockLocation[]).map((loc) => ({
        ...loc,
        device_count: devList.filter((d) => d.work_location_id === loc.id).length,
        employee_count: empList.filter(
          (e) =>
            e.default_work_location_id === loc.id ||
            (e as any).work_location_id === loc.id ||
            e.site?.toLowerCase() === loc.name?.toLowerCase()
        ).length,
      }));
      setLocations(enrichedLocations);
      setCommands(cmdData);
      setFailed(false);
    } catch (err) {
      console.error("Error fetching terminal data:", err);
      setFailed(true);
      if (quiet !== true) toast(appUiText("Error"), appUiText("Could not load terminal data"), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filtered devices
  const filteredDevices = useMemo(() => {
    return devices.filter((d) => {
      const matchBranch = selectedBranchId === "all" || d.branch_id === selectedBranchId;
      const term = searchTerm.toLowerCase().trim();
      if (!term) return matchBranch;
      const matchSearch =
        d.device_name?.toLowerCase().includes(term) ||
        d.device_serial?.toLowerCase().includes(term) ||
        d.device_ip?.toLowerCase().includes(term) ||
        d.device_model?.toLowerCase().includes(term);
      return matchBranch && matchSearch;
    });
  }, [devices, selectedBranchId, searchTerm]);

  // Filtered locations
  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      const matchBranch = selectedBranchId === "all" || loc.branch_id === selectedBranchId;
      const term = searchTerm.toLowerCase().trim();
      if (!term) return matchBranch;
      const matchSearch =
        loc.name?.toLowerCase().includes(term) ||
        loc.address?.toLowerCase().includes(term) ||
        loc.city?.toLowerCase().includes(term);
      return matchBranch && matchSearch;
    });
  }, [locations, selectedBranchId, searchTerm]);

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const matchBranch = selectedBranchId === "all" || emp.branch_id === selectedBranchId;
      const term = searchTerm.toLowerCase().trim();
      if (!term) return matchBranch;
      const fullName = `${emp.first_name} ${emp.last_name}`.toLowerCase();
      const matchSearch =
        fullName.includes(term) ||
        emp.employee_code?.toLowerCase().includes(term) ||
        emp.biometric_user_id?.toLowerCase().includes(term) ||
        emp.department?.toLowerCase().includes(term) ||
        emp.site?.toLowerCase().includes(term) ||
        emp.work_locations?.name?.toLowerCase().includes(term);
      return matchBranch && matchSearch;
    });
  }, [employees, selectedBranchId, searchTerm]);

  // Device Modal handlers
  const openAddDevice = useCallback(() => {
    setEditingDevice(null);
    setDeviceMode("edit");
  }, []);

  const openEditDevice = useCallback((device: TerminalDevice, mode: "edit" | "assign" = "edit") => {
    setEditingDevice(device);
    setDeviceMode(mode);
  }, []);

  const closeDeviceModal = useCallback(() => {
    setDeviceMode(null);
    setEditingDevice(null);
  }, []);

  // Clock Location Modal handlers
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<ClockLocation | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);

  const openAddLocation = useCallback(() => {
    setEditingLocation(null);
    setIsLocationModalOpen(true);
  }, []);

  const openEditLocation = useCallback((location: ClockLocation) => {
    setEditingLocation(location);
    setIsLocationModalOpen(true);
  }, []);

  const closeLocationModal = useCallback(() => {
    setIsLocationModalOpen(false);
    setEditingLocation(null);
  }, []);

  const handleSaveLocation = async (form: ClockLocationFormState) => {
    setSavingLocation(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        branch_id: form.branch_id || (selectedBranchId !== "all" ? selectedBranchId : branches[0]?.id) || null,
        address: form.address?.trim() || null,
        city: form.city?.trim() || null,
        site_type: form.site_type || "Office",
        status: form.status || "active",
        latitude: form.latitude ? parseFloat(form.latitude) : null,
        longitude: form.longitude ? parseFloat(form.longitude) : null,
        geofence_radius_m: form.geofence_radius_m ? parseInt(form.geofence_radius_m, 10) : 100,
      };

      const options = { headers: { "Idempotency-Key": crypto.randomUUID() } };
      if (editingLocation) {
        await api.put(`/organization/work-sites/${editingLocation.id}`, payload, options);
        toast(appUiText("Success"), appUiText("Clock location \"{{value0}}\" updated", { value0: (form.name) }), "success");
      } else {
        await api.post("/organization/work-sites", payload, options);
        toast(appUiText("Success"), appUiText("Clock location \"{{value0}}\" created", { value0: (form.name) }), "success");
      }
      closeLocationModal();
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save location";
      toast(appUiText("Error"), msg, "error");
    } finally {
      setSavingLocation(false);
    }
  };

  const handleDeleteLocation = async (loc: ClockLocation) => {
    if (!await confirmAction(appUiText("Are you sure you want to delete clock location \"{{value0}}\"?", { value0: (loc.name) }))) {
      return;
    }
    try {
      await api.delete(`/organization/work-sites/${loc.id}`, { headers: { "Idempotency-Key": crypto.randomUUID() } });
      toast(appUiText("Deleted"), appUiText("Clock location \"{{value0}}\" removed", { value0: (loc.name) }), "success");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete location";
      toast(appUiText("Error"), msg, "error");
    }
  };

  const handleSaveDevice = async (form: BiometricDeviceFormState) => {
    if (!branches.some(branch => branch.id === form.branch_id)) {
      toast(appUiText("Required fields"), appUiText("Select Business Unit"), "error");
      return;
    }
    if (form.work_location_id && !locations.some(site => site.id === form.work_location_id && site.branch_id === form.branch_id)) {
      toast(appUiText("Required fields"), appUiText("Select Site"), "error");
      return;
    }
    setSavingDevice(true);
    const assignment = {
      branch_id: form.branch_id,
      work_location_id: form.work_location_id || null,
    };
    const payload = {
      ...assignment,
      device_name: form.device_name.trim(),
      device_serial: form.device_serial.trim(),
      device_ip: form.device_ip.trim() || null,
      device_port: parseInt(form.device_port || "4370", 10) || 4370,
      device_model: form.device_model.trim() || null,
    };

    try {
      if (editingDevice) {
        await api.put(`/attendance/terminal/devices/${editingDevice.id}`, deviceMode === "assign" ? assignment : payload);
        toast(appUiText("Success"), appUiText("Terminal \"{{value0}}\" updated", { value0: (form.device_name) }), "success");
      } else {
        const created = await api.post<{ id: string }>("/attendance/terminal/devices", payload);
        setSavedDeviceId(created.id);
        toast(appUiText("Success"), appUiText("{{value0}} was saved. Waiting for the machine to connect.", { value0: (form.device_name) }), "success");
      }
      closeDeviceModal();
      if (selectedBranchId !== "all" && form.branch_id) setSelectedBranchId(form.branch_id);
      fetchData();
    } catch (err: unknown) {
      // Shown in the form, which keeps what was typed.
      return err instanceof Error ? err.message : "Failed to save device";
    } finally {
      setSavingDevice(false);
    }
  };

  const handleDeleteDevice = async (device: TerminalDevice) => {
    if (!await confirmAction(appUiText("Are you sure you want to delete terminal \"{{value0}}\" ({{value1}})?", { value0: (device.device_name), value1: (device.device_serial) }))) {
      return;
    }
    try {
      await api.delete(`/attendance/terminal/devices/${device.id}`);
      toast(appUiText("Deleted"), appUiText("Terminal \"{{value0}}\" removed", { value0: (device.device_name) }), "success");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete terminal";
      toast(appUiText("Error"), msg, "error");
    }
  };

  const handleTogglePower = async (device: TerminalDevice) => {
    const on = device.connection_status === "off";
    if (!on) {
      const users = employees.filter((employee) => employee.branch_id === device.branch_id
        && (!device.work_location_id || employee.default_work_location_id === device.work_location_id)).length;
      const warning = appUiText("{{value0}} employees use this machine. New clock-ins from it will not be counted.", { value0: users });
      if (!await confirmAction(warning)) return;
    }
    try {
      await api.post(`/attendance/terminal/devices/${device.id}/${on ? "turn-on" : "turn-off"}`);
      toast(appUiText("Success"), appUiText(on ? "Device turned on" : "Device turned off"), "success");
      fetchData();
    } catch (err: unknown) {
      toast(appUiText("Error"), err instanceof Error ? err.message : appUiText("Failed to save device"), "error");
    }
  };

  // Test Ping
  const handleTestPing = async (device: TerminalDevice) => {
    setTestingPingId(device.id);
    try {
      // Marks the terminal online on the server; it does not reach the machine (its ADMS heartbeat does).
      const { online: isOnline } = await api.post<{ online: boolean }>(`/attendance/terminal/devices/${device.id}/ping`);

      toast(
        isOnline ? appUiText("Terminal Online") : appUiText("Terminal Offline"),
        appUiText("Ping responded from {{value0}} ({{value1}})", { value0: (device.device_name), value1: (device.device_ip || "Cloud ADMS") }),
        isOnline ? "success" : "warning"
      );
      fetchData();
    } catch {
      toast(appUiText("Ping Failed"), appUiText("Could not reach {{value0}}", { value0: (device.device_name) }), "error");
    } finally {
      setTestingPingId(null);
    }
  };

  // Sync Employees to Device
  const handleSyncEmployeesToDevice = async (device: TerminalDevice, specificEmpIds?: string[]) => {
    if (!device.device_serial) {
      toast(appUiText("Error"), appUiText("Terminal has no serial number configured"), "error");
      return;
    }

    setSyncingDeviceId(device.id);
    try {
      // The server picks the employees (in scope), checks every Device User ID and builds the commands.
      const result = await api.post<{ queued: number }>(`/attendance/terminal/devices/${device.id}/sync-employees`, {
        employeeIds: specificEmpIds && specificEmpIds.length > 0 ? specificEmpIds : undefined,
      });
      const message = device.connection_status === "offline"
        ? appUiText("{{value0}} is offline. It will sync when it connects again.", { value0: device.device_name })
        : appUiText("Sync requested. {{value0}} will answer the next time it contacts Samaki.", { value0: device.device_name });
      toast(appUiText("Sync Queued!"), `${message} (${result.queued})`, "success");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sync failed";
      toast(/active employees/i.test(msg) ? appUiText("No Employees") : appUiText("Sync Failed"), msg, /active employees/i.test(msg) ? "warning" : "error");
    } finally {
      setSyncingDeviceId(null);
    }
  };

  // Auto-generate missing PINs for all active employees
  const handleAutoAssignPins = async () => {
    const unassigned = employees.filter((e) => !e.biometric_user_id || isNaN(parseInt(e.biometric_user_id, 10)));
    if (unassigned.length === 0) {
      toast(appUiText("All Assigned"), appUiText("All active employees already have biometric PINs configured."), "info");
      return;
    }

    try {
      // One server transaction, continuing after the highest ID in use company-wide.
      const { assigned } = await api.post<{ assigned: number }>("/attendance/terminal/auto-assign-pins");
      toast(appUiText("PINs Assigned"), appUiText("Successfully assigned unique biometric PINs to {{value0}} employees.", { value0: (assigned) }), "success");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to assign PINs";
      toast(appUiText("Error"), msg, "error");
    }
  };

  // Convert locations to WorkSite format expected by BiometricDeviceModal
  const workSitesForModal: WorkSite[] = useMemo(() => {
    return locations.map((loc) => ({
      id: loc.id,
      branch_id: loc.branch_id || "",
      name: loc.name,
      description: loc.description || undefined,
      address: loc.address || undefined,
      city: loc.city || undefined,
      latitude: loc.latitude ?? undefined,
      longitude: loc.longitude ?? undefined,
      geofence_radius_m: loc.geofence_radius_m ?? 100,
      status: (loc.status as any) || "active",
      is_default: loc.is_default,
    })) as unknown as WorkSite[];
  }, [locations]);

  return {
    loading,
    devices,
    filteredDevices,
    locations,
    filteredLocations,
    employees,
    filteredEmployees,
    branches,
    commands,
    selectedBranchId,
    setSelectedBranchId,
    searchTerm,
    setSearchTerm,
    isDeviceModalOpen: deviceMode !== null,
    assignmentOnly: deviceMode === "assign",
    editingDevice,
    savingDevice,
    isLocationModalOpen,
    editingLocation,
    savingLocation,
    testingPingId,
    syncingDeviceId,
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
    handleTogglePower,
    handleTestPing,
    handleSyncEmployeesToDevice,
    handleAutoAssignPins,
    refreshData: fetchData,
    refreshQuietly: () => fetchData(true),
    failed,
    savedDeviceId,
  };
}

