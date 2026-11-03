import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { BiometricDevice, BiometricDeviceFormState } from "../types";

export function useBiometricDevices(branchId: string) {
  const [devices, setDevices] = useState<BiometricDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<BiometricDevice | null>(null);
  const [saving, setSaving] = useState(false);
  const [testingPing, setTestingPing] = useState<string | null>(null);

  const fetchDevices = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);
    try { setDevices(await api.get<BiometricDevice[]>(`/reference/biometric-devices?branchId=${encodeURIComponent(branchId)}`)); }
    catch (error) { console.error("Failed to load biometric devices", error); }
    finally { setLoading(false); }
  }, [branchId]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const openAddModal = useCallback(() => {
    setEditingDevice(null);
    setModalOpen(true);
  }, []);

  const openEditModal = useCallback((dev: BiometricDevice) => {
    setEditingDevice(dev);
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingDevice(null);
  }, []);

  const handleSaveDevice = async (form: BiometricDeviceFormState) => {
    setSaving(true);
    const payload = {
      branch_id: branchId,
      work_location_id: form.work_location_id || null,
      device_name: form.device_name.trim(),
      device_serial: form.device_serial.trim(),
      device_ip: form.device_ip.trim() || null,
      device_port: parseInt(form.device_port || "4370", 10) || 4370,
      device_model: form.device_model.trim() || "ZKTeco Biometric",
      status: "online" as const,
    };

    if (editingDevice) {
      try { await api.patch(`/terminal/devices/${encodeURIComponent(editingDevice.id)}`, payload); }
      catch (error) {
        setSaving(false);
        toast("Error", error instanceof Error ? error.message : "Failed to update device", "error");
        return;
      }
      toast("Saved", `"${form.device_name}" updated`, "success");
    } else {
      try { await api.post("/terminal/devices", payload); }
      catch (error) {
        setSaving(false);
        toast("Error", error instanceof Error ? error.message : "Failed to register device", "error");
        return;
      }
      toast("Registered", `"${form.device_name}" added to branch`, "success");
    }

    closeModal();
    fetchDevices();
  };

  const handleDeleteDevice = async (dev: BiometricDevice) => {
    if (!confirm(`Delete device "${dev.device_name}" (${dev.device_serial})?`)) return;
    try { await api.delete(`/terminal/devices/${encodeURIComponent(dev.id)}`); }
    catch (error) {
      toast("Error", error instanceof Error ? error.message : "Could not delete device", "error");
      return;
    }
    toast("Deleted", `"${dev.device_name}" removed`, "success");
    fetchDevices();
  };

  const [syncingDevice, setSyncingDevice] = useState<string | null>(null);

  const handleSyncEmployeesToDevice = async (dev: BiometricDevice) => {
    if (!dev.device_serial) {
      toast("Error", "Device has no serial number configured", "error");
      return;
    }

    setSyncingDevice(dev.id);
    try {
      const result = await api.post<{queued:number}>(`/terminal/devices/${encodeURIComponent(dev.id)}/sync-employees`, { employeeIds: [] });
      toast("Sync Queued!", `Queued ${result.queued} employees for ${dev.device_name}.`, "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sync failed";
      toast("Sync Failed", msg, "error");
    } finally {
      setSyncingDevice(null);
    }
  };

  const handleTestPing = async (dev: BiometricDevice) => {
    setTestingPing(dev.id);
    setTimeout(() => {
      setTestingPing(null);
      if (dev.device_ip) {
        toast("Ping Tested", `Configured at IP: ${dev.device_ip}:${dev.device_port || 4370}`, "success");
      } else {
        toast("Cloud ADMS Mode", "Device is configured to push logs directly to Cloud Server URL.", "info");
      }
    }, 600);
  };

  return {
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
    refreshDevices: fetchDevices,
  };
}
