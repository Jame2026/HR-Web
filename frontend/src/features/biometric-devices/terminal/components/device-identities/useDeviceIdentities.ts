import { useState, useMemo, useEffect, useCallback } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import type { TerminalEmployee } from "../../types";
import type { DeviceIdentification, SortField, SortOrder } from "./types";

export function useDeviceIdentities(_employees: TerminalEmployee[], onRefresh?: () => void) {
  const [loading, setLoading] = useState(true);
  const [deviceList, setDeviceList] = useState<DeviceIdentification[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Approved" | "Pending" | "Rejected">("all");
  const [siteFilter, setSiteFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("no");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [viewingDevice, setViewingDevice] = useState<DeviceIdentification | null>(null);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api.get<DeviceIdentification[]>("/attendance/terminal/device-identifications");
      setDeviceList(rows);
    } catch (error) {
      toast("Load Failed", error instanceof Error ? error.message : "Could not load device identifications", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  const uniqueSites = useMemo(
    () => Array.from(new Set(deviceList.map((device) => device.site_name))).filter(Boolean).sort((a, b) => a < b ? -1 : a > b ? 1 : 0),
    [deviceList]
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortOrder((current) => current === "asc" ? "desc" : "asc");
    else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const filteredDevices = useMemo(() => deviceList
    .filter((device) => {
      if (searchInput.trim()) {
        const query = searchInput.toLowerCase().trim();
        const matches = [device.user_name, device.phone_name, device.device_uuid, device.site_name, device.manufacturer, device.model_info]
          .some((value) => value.toLowerCase().includes(query));
        if (!matches) return false;
      }
      if (statusFilter !== "all" && device.status !== statusFilter) return false;
      if (siteFilter !== "all" && device.site_name !== siteFilter) return false;
      return true;
    })
    .sort((a, b) => {
      let valueA = "";
      let valueB = "";
      if (sortField === "user_name") { valueA = a.user_name.toLowerCase(); valueB = b.user_name.toLowerCase(); }
      else if (sortField === "phone_name") { valueA = a.phone_name.toLowerCase(); valueB = b.phone_name.toLowerCase(); }
      else if (sortField === "site_name") { valueA = a.site_name.toLowerCase(); valueB = b.site_name.toLowerCase(); }
      else if (sortField === "manufacturer") { valueA = a.manufacturer.toLowerCase(); valueB = b.manufacturer.toLowerCase(); }
      else if (sortField === "request_date") { valueA = a.request_date; valueB = b.request_date; }
      else if (sortField === "status") { valueA = a.status.toLowerCase(); valueB = b.status.toLowerCase(); }
      return valueA.localeCompare(valueB) * (sortOrder === "asc" ? 1 : -1);
    }), [deviceList, searchInput, statusFilter, siteFilter, sortField, sortOrder]);

  const changeStatus = useCallback(async (device: DeviceIdentification, status: "Approved" | "Rejected") => {
    try {
      const updated = await api.patch<DeviceIdentification>(
        `/attendance/terminal/device-identifications/${device.id}/status`,
        { status: status.toLowerCase() }
      );
      setDeviceList((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      setViewingDevice((current) => current?.id === updated.id ? updated : current);
      toast(status === "Approved" ? "Device Approved" : "Device Rejected", `${device.phone_name} for ${device.user_name} was ${status.toLowerCase()}.`, status === "Approved" ? "success" : "info");
    } catch (error) {
      toast("Update Failed", error instanceof Error ? error.message : "Could not update device status", "error");
    }
  }, []);

  const handleApprove = (device: DeviceIdentification) => changeStatus(device, "Approved");
  const handleReject = (device: DeviceIdentification) => changeStatus(device, "Rejected");

  const handleRegisterDevice = async (device: DeviceIdentification): Promise<boolean> => {
    try {
      const created = await api.post<DeviceIdentification>("/attendance/terminal/device-identifications", {
        employee_id: device.employee_id,
        device_uuid: device.device_uuid,
        device_label: device.phone_name,
        manufacturer: device.manufacturer,
        os: device.os,
        model_info: device.model_info,
      });
      setDeviceList((current) => [created, ...current.filter((entry) => entry.id !== created.id)]);
      toast("Device Registered", `${created.phone_name} was registered and is pending approval.`, "success");
      onRefresh?.();
      return true;
    } catch (error) {
      toast("Registration Failed", error instanceof Error ? error.message : "Could not register device", "error");
      return false;
    }
  };

  return {
    loading,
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
    refreshDevices: loadDevices,
  };
}
