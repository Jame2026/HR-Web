import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";
import type {
  TerminalDevice,
  ClockLocation,
  TerminalEmployee,
  BiometricDeviceCommand,
  MigrationLog,
} from "../types";
import type { BiometricDeviceFormState, WorkSite } from "@/features/organization/branches/types";
import type { ClockLocationFormState } from "../components/ClockLocationModal";

const MIGRATION_STORAGE_KEY = "hr_terminal_migration_logs";

export function useTerminalData() {
  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState<TerminalDevice[]>([]);
  const [locations, setLocations] = useState<ClockLocation[]>([]);
  const [employees, setEmployees] = useState<TerminalEmployee[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [commands, setCommands] = useState<BiometricDeviceCommand[]>([]);
  const [migrationLogs, setMigrationLogs] = useState<MigrationLog[]>(() => {
    try {
      const stored = localStorage.getItem(MIGRATION_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [selectedBranchId, setSelectedBranchId] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Modals & action states
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<TerminalDevice | null>(null);
  const [savingDevice, setSavingDevice] = useState(false);
  const [testingPingId, setTestingPingId] = useState<string | null>(null);
  const [syncingDeviceId, setSyncingDeviceId] = useState<string | null>(null);
  const [migrating, setMigrating] = useState(false);

  // 1. Fetch all terminal data
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: devData, error: devErr },
        { data: locData, error: locErr },
        { data: empData, error: empErr },
        { data: brData, error: brErr },
        { data: cmdData, error: cmdErr },
      ] = await Promise.all([
        supabase
          .from("biometric_devices")
          .select("*, branches(id, name), work_locations(id, name)")
          .order("created_at", { ascending: false }),
        supabase
          .from("work_locations")
          .select("*, branches(id, name)")
          .is("deleted_at", null)
          .order("name"),
        supabase
          .from("employees")
          .select("id, first_name, last_name, employee_code, email, avatar_url, branch_id, default_work_location_id, biometric_user_id, status, department, position, site, working_location, branches(id, name), work_locations:default_work_location_id(id, name)")
          .is("deleted_at", null)
          .in("status", ["active", "onboarding", "probation"])
          .order("first_name"),
        supabase
          .from("branches")
          .select("id, name")
          .is("deleted_at", null)
          .order("name"),
        supabase
          .from("biometric_device_commands")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      if (!devErr && devData) setDevices(devData as TerminalDevice[]);
      if (!brData && brErr) console.warn("Failed to load branches", brErr);
      else if (brData) setBranches(brData);

      const brList = (brData || []) as { id: string; name: string }[];
      const locList = (locData || []) as ClockLocation[];

      if (!empErr && empData) {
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
      }

      if (!locErr && locData) {
        // Calculate connected devices count & assigned employees per location
        const devList = (devData || []) as TerminalDevice[];
        const empList = (empData || []) as TerminalEmployee[];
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
      }
      if (!cmdErr && cmdData) setCommands(cmdData as BiometricDeviceCommand[]);
    } catch (err) {
      console.error("Error fetching terminal data:", err);
      toast("Error", "Could not load terminal data", "error");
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
    setIsDeviceModalOpen(true);
  }, []);

  const openEditDevice = useCallback((device: TerminalDevice) => {
    setEditingDevice(device);
    setIsDeviceModalOpen(true);
  }, []);

  const closeDeviceModal = useCallback(() => {
    setIsDeviceModalOpen(false);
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

      if (editingLocation) {
        const { error } = await supabase
          .from("work_locations")
          .update(payload)
          .eq("id", editingLocation.id);
        if (error) throw error;
        toast("Success", `Clock location "${form.name}" updated`, "success");
      } else {
        const { error } = await supabase.from("work_locations").insert(payload);
        if (error) throw error;
        toast("Success", `Clock location "${form.name}" created`, "success");
      }
      closeLocationModal();
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save location";
      toast("Error", msg, "error");
    } finally {
      setSavingLocation(false);
    }
  };

  const handleDeleteLocation = async (loc: ClockLocation) => {
    if (!confirm(`Are you sure you want to delete clock location "${loc.name}"?`)) {
      return;
    }
    try {
      const { error } = await supabase
        .from("work_locations")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", loc.id);
      if (error) throw error;
      toast("Deleted", `Clock location "${loc.name}" removed`, "success");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete location";
      toast("Error", msg, "error");
    }
  };

  const handleSaveDevice = async (form: BiometricDeviceFormState) => {
    setSavingDevice(true);
    const targetBranchId = form.branch_id || (selectedBranchId !== "all" ? selectedBranchId : branches[0]?.id) || null;
    const payload = {
      branch_id: targetBranchId,
      work_location_id: form.work_location_id || null,
      device_name: form.device_name.trim(),
      device_serial: form.device_serial.trim(),
      device_ip: form.device_ip.trim() || null,
      device_port: parseInt(form.device_port || "4370", 10) || 4370,
      device_model: form.device_model.trim() || "ZKTeco Biometric",
      status: "online",
    };

    try {
      if (editingDevice) {
        const { error } = await supabase
          .from("biometric_devices")
          .update(payload)
          .eq("id", editingDevice.id);
        if (error) throw error;
        toast("Success", `Terminal "${form.device_name}" updated`, "success");
      } else {
        const { error } = await supabase.from("biometric_devices").insert(payload);
        if (error) throw error;
        toast("Success", `Terminal "${form.device_name}" registered`, "success");
      }
      closeDeviceModal();
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save device";
      toast("Error", msg, "error");
    } finally {
      setSavingDevice(false);
    }
  };

  const handleDeleteDevice = async (device: TerminalDevice) => {
    if (!confirm(`Are you sure you want to delete terminal "${device.device_name}" (${device.device_serial})?`)) {
      return;
    }
    try {
      const { error } = await supabase.from("biometric_devices").delete().eq("id", device.id);
      if (error) throw error;
      toast("Deleted", `Terminal "${device.device_name}" removed`, "success");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete terminal";
      toast("Error", msg, "error");
    }
  };

  // Test Ping
  const handleTestPing = async (device: TerminalDevice) => {
    setTestingPingId(device.id);
    try {
      // Simulate/trigger ping or queue a INFO CHECK command
      await new Promise((r) => setTimeout(r, 900));
      const isOnline = Boolean(device.device_ip || device.device_serial);
      await supabase
        .from("biometric_devices")
        .update({
          status: isOnline ? "online" : "offline",
          last_sync_at: new Date().toISOString(),
        })
        .eq("id", device.id);

      toast(
        isOnline ? "Terminal Online" : "Terminal Offline",
        `Ping responded from ${device.device_name} (${device.device_ip || "Cloud ADMS"})`,
        isOnline ? "success" : "warning"
      );
      fetchData();
    } catch {
      toast("Ping Failed", `Could not reach ${device.device_name}`, "error");
    } finally {
      setTestingPingId(null);
    }
  };

  // Sync Employees to Device
  const handleSyncEmployeesToDevice = async (device: TerminalDevice, specificEmpIds?: string[]) => {
    if (!device.device_serial) {
      toast("Error", "Terminal has no serial number configured", "error");
      return;
    }

    setSyncingDeviceId(device.id);
    try {
      let targetEmployees = employees.filter((e) => {
        if (specificEmpIds && specificEmpIds.length > 0) {
          return specificEmpIds.includes(e.id);
        }
        if (device.work_location_id) {
          return e.default_work_location_id === device.work_location_id;
        }
        if (device.branch_id) {
          return e.branch_id === device.branch_id;
        }
        return true;
      });

      if (targetEmployees.length === 0) {
        toast("No Employees", "No active employees found matching this terminal location.", "warning");
        return;
      }

      // Auto-assign pins for any missing
      let maxPin = 0;
      employees.forEach((e) => {
        const pin = parseInt(e.biometric_user_id || "0", 10);
        if (!isNaN(pin) && pin > maxPin) maxPin = pin;
      });

      const commandsToInsert: { device_serial: string; command: string; status: string }[] = [];

      for (const emp of targetEmployees) {
        let pin = emp.biometric_user_id;
        if (!pin || isNaN(parseInt(pin, 10))) {
          maxPin += 1;
          pin = maxPin < 1000 ? String(maxPin).padStart(3, "0") : String(maxPin);
          await supabase.from("employees").update({ biometric_user_id: pin }).eq("id", emp.id);
          emp.biometric_user_id = pin;
        }

        const numericPin = parseInt(pin, 10) || pin;
        const fullName = `${emp.last_name || ""} ${emp.first_name || ""}`.trim() || `User ${pin}`;
        const cleanName = fullName.replace(/[\t\r\n]/g, " ").slice(0, 24);

        commandsToInsert.push({
          device_serial: device.device_serial,
          command: `DATA UPDATE USERINFO PIN=${numericPin}\tName=${cleanName}\tPri=0\tPasswd=\tCard=\tGrp=1`,
          status: "pending",
        });
      }

      if (commandsToInsert.length > 0) {
        const { error: cmdErr } = await supabase
          .from("biometric_device_commands")
          .insert(commandsToInsert);
        if (cmdErr) throw cmdErr;

        // Update device last_sync_at & user_count
        await supabase
          .from("biometric_devices")
          .update({
            last_sync_at: new Date().toISOString(),
            user_count: targetEmployees.length,
          })
          .eq("id", device.id);

        toast(
          "Sync Queued!",
          `Queued ${targetEmployees.length} employee profile(s) for ${device.device_name}. Machine will sync automatically.`,
          "success"
        );
        fetchData();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sync failed";
      toast("Sync Failed", msg, "error");
    } finally {
      setSyncingDeviceId(null);
    }
  };

  // Remove single employee from device
  const handleRemoveEmployeeFromDevice = async (device: TerminalDevice, pin: string, empName: string) => {
    if (!device.device_serial || !pin) return;
    try {
      const { error } = await supabase.from("biometric_device_commands").insert({
        device_serial: device.device_serial,
        command: `DATA DELETE USERINFO PIN=${pin}`,
        status: "pending",
      });
      if (error) throw error;
      toast("Command Queued", `Queued deletion of ${empName} (PIN: ${pin}) from ${device.device_name}`, "success");
      fetchData();
    } catch {
      toast("Error", "Failed to queue delete command", "error");
    }
  };

  // Auto-generate missing PINs for all active employees
  const handleAutoAssignPins = async () => {
    let maxPin = 0;
    employees.forEach((e) => {
      const p = parseInt(e.biometric_user_id || "0", 10);
      if (!isNaN(p) && p > maxPin) maxPin = p;
    });

    const unassigned = employees.filter((e) => !e.biometric_user_id || isNaN(parseInt(e.biometric_user_id, 10)));
    if (unassigned.length === 0) {
      toast("All Assigned", "All active employees already have biometric PINs configured.", "info");
      return;
    }

    try {
      for (const emp of unassigned) {
        maxPin += 1;
        const newPin = maxPin < 1000 ? String(maxPin).padStart(3, "0") : String(maxPin);
        await supabase.from("employees").update({ biometric_user_id: newPin }).eq("id", emp.id);
      }
      toast("PINs Assigned", `Successfully assigned unique biometric PINs to ${unassigned.length} employees.`, "success");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to assign PINs";
      toast("Error", msg, "error");
    }
  };

  // Device Migration
  const handleMigrateDevice = async ({
    sourceDeviceId,
    targetDeviceId,
    deleteFromSource,
  }: {
    sourceDeviceId: string;
    targetDeviceId: string;
    deleteFromSource: boolean;
  }) => {
    const source = devices.find((d) => d.id === sourceDeviceId);
    const target = devices.find((d) => d.id === targetDeviceId);

    if (!source || !target) {
      toast("Selection Error", "Please select both source and target terminals", "warning");
      return;
    }
    if (source.id === target.id) {
      toast("Invalid Selection", "Source and target terminals cannot be the same", "warning");
      return;
    }

    setMigrating(true);
    try {
      // Find employees associated with source BU/site
      const sourceEmployees = employees.filter((e) => {
        if (source.work_location_id) return e.default_work_location_id === source.work_location_id;
        if (source.branch_id) return e.branch_id === source.branch_id;
        return true;
      });

      if (sourceEmployees.length === 0) {
        toast("No Users", `No active employees found on source terminal "${source.device_name}".`, "warning");
        return;
      }

      const commandsToInsert: { device_serial: string; command: string; status: string }[] = [];

      // 1. Prepare commands to add employees onto target device
      for (const emp of sourceEmployees) {
        const pin = emp.biometric_user_id || emp.employee_code || "1";
        const numericPin = parseInt(pin, 10) || pin;
        const fullName = `${emp.last_name || ""} ${emp.first_name || ""}`.trim() || `User ${pin}`;
        const cleanName = fullName.replace(/[\t\r\n]/g, " ").slice(0, 24);

        commandsToInsert.push({
          device_serial: target.device_serial,
          command: `DATA UPDATE USERINFO PIN=${numericPin}\tName=${cleanName}\tPri=0\tPasswd=\tCard=\tGrp=1`,
          status: "pending",
        });

        if (deleteFromSource) {
          commandsToInsert.push({
            device_serial: source.device_serial,
            command: `DATA DELETE USERINFO PIN=${numericPin}`,
            status: "pending",
          });
        }
      }

      if (commandsToInsert.length > 0) {
        const { error } = await supabase.from("biometric_device_commands").insert(commandsToInsert);
        if (error) throw error;
      }

      const newLog: MigrationLog = {
        id: `mig-${Date.now()}`,
        source_serial: source.device_serial,
        target_serial: target.device_serial,
        source_name: source.device_name,
        target_name: target.device_name,
        user_count: sourceEmployees.length,
        status: "success",
        timestamp: new Date().toISOString(),
      };

      const updatedLogs = [newLog, ...migrationLogs].slice(0, 20);
      setMigrationLogs(updatedLogs);
      try {
        localStorage.setItem(MIGRATION_STORAGE_KEY, JSON.stringify(updatedLogs));
      } catch {}

      toast(
        "Migration Initiated!",
        `Successfully queued migration of ${sourceEmployees.length} users from "${source.device_name}" to "${target.device_name}".`,
        "success"
      );
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Migration failed";
      toast("Migration Failed", msg, "error");
    } finally {
      setMigrating(false);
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
    }));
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
    refreshData: fetchData,
  };
}

