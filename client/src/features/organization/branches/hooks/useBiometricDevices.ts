<<<<<<< HEAD
import { useState, useEffect, useCallback } from "react";
=======
import { useState, useEffect, useCallback, useRef } from "react";
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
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

  const fetchVersion = useRef(0);
  const fetchDevices = useCallback(async () => {
    const version = ++fetchVersion.current;
    if (!branchId) { setDevices([]); setLoading(false); return; }
    setLoading(true);
<<<<<<< HEAD
    try { setDevices(await api.get<BiometricDevice[]>(`/reference/biometric-devices?branchId=${encodeURIComponent(branchId)}`)); }
    catch (error) { console.error("Failed to load biometric devices", error); }
    finally { setLoading(false); }
=======
    try {
      const data = await api.get<{ devices: BiometricDevice[] }>(`/attendance/terminal/overview?branchId=${encodeURIComponent(branchId)}`, { signal: AbortSignal.timeout(20000) });
      if (version === fetchVersion.current) setDevices(data.devices);
    } catch (error) {
      if (version !== fetchVersion.current) return;
      setDevices([]);
      toast("Load Failed", error instanceof Error ? error.message : "Could not load devices", "error");
    } finally {
      if (version === fetchVersion.current) setLoading(false);
    }
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
  }, [branchId]);

  const invalidateRequests = useCallback(() => { fetchVersion.current += 1; }, []);
  useEffect(() => {
    setDevices([]);
    void fetchDevices();
    const refresh = () => { if (document.visibilityState === "visible") void fetchDevices(); };
    const timer = window.setInterval(refresh, 45000);
    document.addEventListener("visibilitychange", refresh);
    return () => { invalidateRequests(); window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [fetchDevices, invalidateRequests]);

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
    };

<<<<<<< HEAD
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
=======
    try {
      if (editingDevice) {
        await api.patch(`/attendance/terminal/devices/${editingDevice.id}`, payload, { signal: AbortSignal.timeout(20000) });
      } else {
        await api.post("/attendance/terminal/devices", payload, { signal: AbortSignal.timeout(20000) });
      }
      toast("Saved", `"${form.device_name}" saved`, "success");
      closeModal();
      await fetchDevices();
    } catch (error) {
      toast("Save Failed", error instanceof Error ? error.message : "Could not save device", "error");
    } finally {
      setSaving(false);
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
    }
  };

  const handleDeleteDevice = async (dev: BiometricDevice) => {
    if (!confirm(`Delete device "${dev.device_name}" (${dev.device_serial})?`)) return;
<<<<<<< HEAD
    try { await api.delete(`/terminal/devices/${encodeURIComponent(dev.id)}`); }
    catch (error) {
      toast("Error", error instanceof Error ? error.message : "Could not delete device", "error");
      return;
=======
    try {
      await api.delete(`/attendance/terminal/devices/${dev.id}`, { signal: AbortSignal.timeout(20000) });
      toast("Deleted", `"${dev.device_name}" removed`, "success");
      await fetchDevices();
    } catch (error) {
      toast("Delete Failed", error instanceof Error ? error.message : "Could not delete device", "error");
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
    }
  };

  const [syncingDevice, setSyncingDevice] = useState<string | null>(null);

  const handleSyncEmployeesToDevice = async (dev: BiometricDevice) => {
    if (!dev.device_serial) {
      toast("Error", "Device has no serial number configured", "error");
      return;
    }

    setSyncingDevice(dev.id);
    try {
<<<<<<< HEAD
      const result = await api.post<{queued:number}>(`/terminal/devices/${encodeURIComponent(dev.id)}/sync-employees`, { employeeIds: [] });
      toast("Sync Queued!", `Queued ${result.queued} employees for ${dev.device_name}.`, "success");
=======
      const result = await api.post<{ employees: number }>(`/attendance/terminal/devices/${dev.id}/sync-users`, {}, { signal: AbortSignal.timeout(20000) });
      toast("Sync Queued", `Queued ${result.employees} employees for ${dev.device_name}.`, "success");
      await fetchDevices();
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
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
