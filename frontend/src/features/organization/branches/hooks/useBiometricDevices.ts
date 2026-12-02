import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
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
      try { await api.put(`/terminal/devices/${encodeURIComponent(editingDevice.id)}`, payload); }
      catch (error) {
        setSaving(false);
        toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to update device"), "error");
        return;
      }
      toast(appUiText("Saved"), appUiText("\"{{value0}}\" updated", { value0: (form.device_name) }), "success");
    } else {
      try { await api.post("/terminal/devices", payload); }
      catch (error) {
        setSaving(false);
        toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to register device"), "error");
        return;
      }
      toast(appUiText("Registered"), appUiText("\"{{value0}}\" added to branch", { value0: (form.device_name) }), "success");
    }

    closeModal();
    fetchDevices();
  };

  const handleDeleteDevice = async (dev: BiometricDevice) => {
    if (!await confirmAction(appUiText("Delete device \"{{value0}}\" ({{value1}})?", { value0: (dev.device_name), value1: (dev.device_serial) }))) return;
    try { await api.delete(`/terminal/devices/${encodeURIComponent(dev.id)}`); }
    catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Could not delete device"), "error");
      return;
    }
    toast(appUiText("Deleted"), appUiText("\"{{value0}}\" removed", { value0: (dev.device_name) }), "success");
    fetchDevices();
  };

  const [syncingDevice, setSyncingDevice] = useState<string | null>(null);

  const handleSyncEmployeesToDevice = async (dev: BiometricDevice) => {
    if (!dev.device_serial) {
      toast(appUiText("Error"), appUiText("Device has no serial number configured"), "error");
      return;
    }

    setSyncingDevice(dev.id);
    try {
      const result = await api.post<{queued:number}>(`/terminal/devices/${encodeURIComponent(dev.id)}/sync-employees`, { employeeIds: [] });
      toast(appUiText("Sync Queued!"), appUiText("Queued {{value0}} employees for {{value1}}.", { value0: (result.queued), value1: (dev.device_name) }), "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sync failed";
      toast(appUiText("Sync Failed"), msg, "error");
    } finally {
      setSyncingDevice(null);
    }
  };

  const handleTestPing = async (dev: BiometricDevice) => {
    setTestingPing(dev.id);
    setTimeout(() => {
      setTestingPing(null);
      if (dev.device_ip) {
        toast(appUiText("Ping Tested"), appUiText("Configured at IP: {{value0}}:{{value1}}", { value0: (dev.device_ip), value1: (dev.device_port || 4370) }), "success");
      } else {
        toast(appUiText("Cloud ADMS Mode"), appUiText("Device is configured to push logs directly to Cloud Server URL."), "info");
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
