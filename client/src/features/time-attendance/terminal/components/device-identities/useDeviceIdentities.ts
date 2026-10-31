import { useState, useMemo, useEffect, useCallback } from "react";
import { toast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import type { TerminalEmployee } from "../../types";
import {
  type DeviceIdentification,
  type SortField,
  type SortOrder,
  STORAGE_KEY,
} from "./types";

export function useDeviceIdentities(_employees: TerminalEmployee[]) {
  const [loading, setLoading] = useState(false);
  const [deviceList, setDeviceList] = useState<DeviceIdentification[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Approved" | "Pending" | "Rejected">("all");
  const [siteFilter, setSiteFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("no");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [viewingDevice, setViewingDevice] = useState<DeviceIdentification | null>(null);

  const saveDevices = useCallback((newList: DeviceIdentification[]) => {
    setDeviceList(newList);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newList));
    } catch { /* best effort: ignore */ }
  }, []);

  // Fetch real database webauthn credentials if available
  useEffect(() => {
    let cancelled = false;
    async function loadDbCredentials() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("webauthn_credentials")
          .select("id, employee_id, credential_id, device_label, created_at, employees(id, first_name, last_name, site, branches(name), work_locations(name))");

        if (!error && data && data.length > 0 && !cancelled) {
          const fromDb: DeviceIdentification[] = data.map((item: any) => {
            const emp = item.employees;
            const fullName = emp ? `${emp.last_name || ""} ${emp.first_name || ""}`.trim() : "Unknown Staff";
            const siteName = emp?.work_locations?.name || emp?.site || emp?.branches?.name || "Main Site";
            const d = new Date(item.created_at);
            const dateStr = !isNaN(d.getTime())
              ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`
              : "Recent";

            return {
              id: item.id,
              employee_id: item.employee_id,
              user_name: fullName,
              phone_name: item.device_label || "Mobile Device",
              device_uuid: item.credential_id || item.id,
              site_name: siteName,
              manufacturer: "Smartphone",
              os: "Android" as const,
              model_info: "Hardware Bound",
              request_date: dateStr,
              status: "Approved" as const,
            };
          });

          // Merge with any local manual registrations (avoiding duplicates)
          setDeviceList((prev) => {
            const existingIds = new Set(fromDb.map((d) => d.id));
            const merged = [...fromDb, ...prev.filter((d) => !existingIds.has(d.id))];
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
            } catch { /* best effort: ignore */ }
            return merged;
          });
        }
      } catch {
        // keep local state
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDbCredentials();
    return () => { cancelled = true; };
  }, []);

  const uniqueSites = useMemo(() => {
    return Array.from(new Set(deviceList.map((d) => d.site_name))).filter(Boolean).sort();
  }, [deviceList]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const filteredDevices = useMemo(() => {
    return deviceList
      .filter((d) => {
        if (searchInput.trim()) {
          const q = searchInput.toLowerCase().trim();
          const match =
            d.user_name.toLowerCase().includes(q) ||
            d.phone_name.toLowerCase().includes(q) ||
            d.device_uuid.toLowerCase().includes(q) ||
            d.site_name.toLowerCase().includes(q) ||
            d.manufacturer.toLowerCase().includes(q) ||
            d.model_info.toLowerCase().includes(q);
          if (!match) return false;
        }
        if (statusFilter !== "all" && d.status !== statusFilter) return false;
        if (siteFilter !== "all" && d.site_name !== siteFilter) return false;
        return true;
      })
      .sort((a, b) => {
        let valA = "";
        let valB = "";
        if (sortField === "user_name") {
          valA = a.user_name.toLowerCase(); valB = b.user_name.toLowerCase();
        } else if (sortField === "phone_name") {
          valA = a.phone_name.toLowerCase(); valB = b.phone_name.toLowerCase();
        } else if (sortField === "site_name") {
          valA = a.site_name.toLowerCase(); valB = b.site_name.toLowerCase();
        } else if (sortField === "manufacturer") {
          valA = a.manufacturer.toLowerCase(); valB = b.manufacturer.toLowerCase();
        } else if (sortField === "request_date") {
          valA = a.request_date.split("/").reverse().join("");
          valB = b.request_date.split("/").reverse().join("");
        } else if (sortField === "status") {
          valA = a.status.toLowerCase(); valB = b.status.toLowerCase();
        } else {
          return 0;
        }
        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
  }, [deviceList, searchInput, statusFilter, siteFilter, sortField, sortOrder]);

  const handleApprove = (device: DeviceIdentification) => {
    const next = deviceList.map((d) =>
      d.id === device.id ? { ...d, status: "Approved" as const } : d
    );
    saveDevices(next);
    if (viewingDevice?.id === device.id) {
      setViewingDevice({ ...viewingDevice, status: "Approved" });
    }
    toast("Device Approved", `${device.phone_name} for ${device.user_name} is approved.`, "success");
  };

  const handleReject = (device: DeviceIdentification) => {
    const next = deviceList.map((d) =>
      d.id === device.id ? { ...d, status: "Rejected" as const } : d
    );
    saveDevices(next);
    if (viewingDevice?.id === device.id) {
      setViewingDevice({ ...viewingDevice, status: "Rejected" });
    }
    toast("Device Rejected", `${device.phone_name} for ${device.user_name} has been rejected.`, "error");
  };

  const handleRegisterDevice = (newDevice: DeviceIdentification) => {
    const next = [newDevice, ...deviceList];
    saveDevices(next);
    toast("Device Registered", `Device registered for ${newDevice.user_name}.`, "success");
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
  };
}
