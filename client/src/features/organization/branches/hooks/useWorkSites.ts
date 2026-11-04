<<<<<<< HEAD
import { useState, useEffect, useCallback } from "react";
=======
import { useState, useEffect, useCallback, useRef } from "react";
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { WorkSite, WorkSiteFormState } from "../types";
export type { WorkSite };

const formatTimeSec = (t?: string, def = "08:00:00") => {
  if (!t || !t.trim()) return def;
  const [h = "00", m = "00", s = "00"] = t.trim().split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:${s.padStart(2, "0")}`;
};

const numeric = (value: string | undefined, label: string, fallback: number): number => {
  if (!value?.trim()) return fallback;
  const result = Number(value);
  if (!Number.isFinite(result)) throw new Error(`${label} must be a number`);
  return result;
};

export function useWorkSites(branchId?: string) {
  const [sites, setSites] = useState<WorkSite[]>([]);
  const [sitesLoading, setSitesLoading] = useState(false);
  const [currentView, setCurrentView] = useState<"table" | "create" | "edit" | "view">("table");
  const [selectedSite, setSelectedSite] = useState<WorkSite | null>(null);
  const [savingSite, setSavingSite] = useState(false);
  const activeBranch = useRef(branchId);
  activeBranch.current = branchId;
  const requestId = useRef(0);
  const requestController = useRef<AbortController | null>(null);
  const mutationKeys = useRef(new Map<string, string>());

  const mutateSite = async (method: "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: object) => {
    const fingerprint = JSON.stringify({ method, path, body });
    const key = mutationKeys.current.get(fingerprint) || crypto.randomUUID();
    mutationKeys.current.set(fingerprint, key);
    const options = { headers: { "Idempotency-Key": key } };
    if (method === "DELETE") await api.delete(path, options);
    else if (method === "POST") await api.post(path, body, options);
    else if (method === "PATCH") await api.patch(path, body, options);
    else await api.put(path, body, options);
    mutationKeys.current.delete(fingerprint);
  };

  const fetchSites = useCallback(async () => {
    if (activeBranch.current !== branchId) return;
    const currentRequest = ++requestId.current;
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    setSitesLoading(true);
<<<<<<< HEAD
    try { setSites(await api.get<WorkSite[]>(`/reference/work-locations${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`)); }
    catch (error) { console.error("Error fetching work sites:", error); }
    finally { setSitesLoading(false); }
  }, [branchId]);

  useEffect(() => { fetchSites(); }, [fetchSites]);
=======
    try {
      const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
      const data = await api.get<WorkSite[]>(`/organization/work-sites${query}`, { signal: controller.signal });
      if (currentRequest === requestId.current) setSites(data);
    } catch (error) {
      if (currentRequest !== requestId.current || controller.signal.aborted) return;
      setSites([]);
      toast("Error", error instanceof Error ? error.message : "Could not load work sites", "error");
    } finally {
      if (currentRequest === requestId.current) setSitesLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    setSites([]);
    setSelectedSite(null);
    setCurrentView("table");
    void fetchSites();
    return () => { requestId.current += 1; requestController.current?.abort(); };
  }, [fetchSites]);
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0

  const openCreate = useCallback(() => { setSelectedSite(null); setCurrentView("create"); }, []);
  const openEdit = useCallback((site: WorkSite) => { setSelectedSite(site); setCurrentView("edit"); }, []);
  const openView = useCallback((site: WorkSite) => { setSelectedSite(site); setCurrentView("view"); }, []);
  const closeForm = useCallback(() => { setCurrentView("table"); setSelectedSite(null); }, []);

  const handleSubmitSite = async (formData: WorkSiteFormState) => {
    setSavingSite(true);
    try {
      const targetBranchId = formData.branch_id || branchId || null;

      const basePayload = {
        branch_id: targetBranchId,
        name: formData.name.trim(),
        description: formData.address?.trim() || formData.description?.trim() || null,
        site_type: formData.site_type || "Store",
        address: formData.address?.trim() || null,
        city: formData.city?.trim() || "Phnom Penh",
        province: formData.province?.trim() || null,
        postal_code: formData.postal_code?.trim() || null,
        country: formData.country?.trim() || "Cambodia",
        phone_number: formData.phone_number?.trim() || null,
        email: formData.email?.trim() || null,
        website: formData.website?.trim() || null,
        status: formData.status || "active",
        latitude: formData.latitude?.trim() ? numeric(formData.latitude, "Latitude", 0) : null,
        longitude: formData.longitude?.trim() ? numeric(formData.longitude, "Longitude", 0) : null,
        geofence_radius_m: numeric(formData.geofence_radius_m, "Geofence radius", 100),
        work_start_time: formatTimeSec(formData.work_start_time, "07:30:00"),
        work_end_time: formatTimeSec(formData.work_end_time, "17:00:00"),
        break_start_time: formatTimeSec(formData.break_start_time, "11:30:00"),
        break_end_time: formatTimeSec(formData.break_end_time, "13:00:00"),
        late_grace_minutes: numeric(formData.late_grace_minutes, "Late grace period", 15),
        early_leave_grace_minutes: numeric(formData.early_leave_grace_minutes, "Early leave grace period", 15),
        morning_check_in_start: formatTimeSec(formData.morning_check_in_start, "06:00:00"),
        morning_check_in_end: formatTimeSec(formData.morning_check_in_end, "09:00:00"),
        morning_check_out_start: formatTimeSec(formData.morning_check_out_start, "10:00:00"),
        morning_check_out_end: formatTimeSec(formData.morning_check_out_end, "12:00:00"),
        afternoon_check_in_start: formatTimeSec(formData.afternoon_check_in_start, "12:00:00"),
        afternoon_check_in_end: formatTimeSec(formData.afternoon_check_in_end, "14:00:00"),
        afternoon_check_out_start: formatTimeSec(formData.afternoon_check_out_start, "16:00:00"),
        afternoon_check_out_end: formatTimeSec(formData.afternoon_check_out_end, "18:00:00"),
        is_four_punch_enabled: formData.is_four_punch_enabled ?? false,
      };

      const fullPayload = {
        ...basePayload,
        additional_branch_ids: formData.additional_branch_ids || [],
        auto_checkout_time: formatTimeSec(formData.auto_checkout_time, "18:00:00"),
        is_auto_checkout_enabled: formData.is_auto_checkout_enabled ?? true,
      };

<<<<<<< HEAD
    let targetSiteId = selectedSite?.id;
    if (selectedSite && (currentView === "edit" || currentView === "create")) {
      try { await api.patch(`/reference/work-locations/${encodeURIComponent(selectedSite.id)}`, fullPayload); }
      catch (error) { setSavingSite(false); return toast("Error", error instanceof Error ? error.message : "Could not update site", "error"); }
      toast("Saved", `"${formData.name}" updated successfully`, "success");
    } else {
      const isFirst = sites.length === 0;
      try { const created = await api.post<WorkSite>("/reference/work-locations", { ...fullPayload, is_default: isFirst }); targetSiteId = created.id; }
      catch (error) { setSavingSite(false); return toast("Error", error instanceof Error ? error.message : "Could not create site", "error"); }
      toast("Created", `"${formData.name}" created successfully`, "success");
    }

    if (formData.additional_branch_ids && formData.additional_branch_ids.length > 0) {
      for (const addBranchId of formData.additional_branch_ids) {
        if (addBranchId !== targetBranchId) {
          await api.post("/reference/work-locations", { ...fullPayload, branch_id: addBranchId, is_default: false });
        }
=======
      if (selectedSite && (currentView === "edit" || currentView === "create")) {
        await mutateSite("PATCH", `/organization/work-sites/${selectedSite.id}`, fullPayload);
        toast("Saved", `"${formData.name}" updated successfully`, "success");
      } else {
        await mutateSite("POST", "/organization/work-sites", fullPayload);
        toast("Created", `"${formData.name}" created successfully`, "success");
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
      }
      if (activeBranch.current !== branchId) return;
      closeForm();
      await fetchSites();
    } catch (error) {
      toast("Error", error instanceof Error ? error.message : "Could not save work site", "error");
    } finally {
      setSavingSite(false);
    }
<<<<<<< HEAD

    if (targetSiteId) {
      await api.patch(`/reference/work-locations/${encodeURIComponent(targetSiteId)}`, { auto_checkout_time: formData.auto_checkout_time || "18:00", is_auto_checkout_enabled: formData.is_auto_checkout_enabled ?? true });
    }

    closeForm();
    fetchSites();
=======
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
  };

  const handleToggleStatus = async (site: WorkSite) => {
    const nextStatus = site.status === "disabled" ? "active" : "disabled";
<<<<<<< HEAD
    try { await api.patch(`/reference/work-locations/${encodeURIComponent(site.id)}`, { status: nextStatus }); }
    catch (error) { return toast("Error", error instanceof Error ? error.message : "Failed to update status", "error"); }
    toast("Status Updated", `"${site.name}" is now ${nextStatus}`, "success");
    fetchSites();
=======
    try {
      await mutateSite("PATCH", `/organization/work-sites/${site.id}`, { status: nextStatus });
      toast("Status Updated", `"${site.name}" is now ${nextStatus}`, "success");
      await fetchSites();
    } catch (error) {
      toast("Error", error instanceof Error ? error.message : "Failed to update status", "error");
    }
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
  };

  const handleSetDefault = async (site: WorkSite) => {
    if (site.is_default) return;
<<<<<<< HEAD
    await api.patch(`/reference/work-locations/${encodeURIComponent(site.id)}/default`, {});
    toast("Updated", `"${site.name}" is now the default site`, "success");
    fetchSites();
=======
    try {
      await mutateSite("PUT", `/organization/work-sites/${site.id}/default`);
      toast("Updated", `"${site.name}" is now the default site for its branch`, "success");
      await fetchSites();
    } catch (error) {
      toast("Error", error instanceof Error ? error.message : "Could not change the default site", "error");
    }
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
  };

  const handleDeleteSite = async (site: WorkSite) => {
    if (!confirm(`Delete site "${site.name}"?`)) return;
<<<<<<< HEAD
    try { await api.delete(`/reference/work-locations/${encodeURIComponent(site.id)}`); }
    catch (error) { return toast("Error", error instanceof Error ? error.message : "Could not delete site", "error"); }
    toast("Deleted", `"${site.name}" has been deleted`, "success");
    fetchSites();
=======
    try {
      await mutateSite("DELETE", `/organization/work-sites/${site.id}`);
      toast("Deleted", `"${site.name}" has been deleted`, "success");
      await fetchSites();
    } catch (error) {
      toast("Error", error instanceof Error ? error.message : "Could not delete site", "error");
    }
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
  };

  return {
    sites, sitesLoading, currentView, selectedSite, savingSite,
    openCreate, openEdit, openView, closeForm,
    handleSubmitSite, handleToggleStatus, handleSetDefault, handleDeleteSite,
  };
}
