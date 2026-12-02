import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { WorkSite, WorkSiteFormState } from "../types";
export type { WorkSite };

const formatTimeSec = (t?: string, def = "08:00:00") => {
  if (!t || !t.trim()) return def;
  const [h = "00", m = "00", s = "00"] = t.trim().split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:${s.padStart(2, "0")}`;
};

function buildSitePayload(formData: WorkSiteFormState, branchId?: string) {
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
    latitude: formData.latitude?.trim() ? parseFloat(formData.latitude) : null,
    longitude: formData.longitude?.trim() ? parseFloat(formData.longitude) : null,
    geofence_radius_m: parseInt(formData.geofence_radius_m || "100", 10) || 100,
    work_start_time: formatTimeSec(formData.work_start_time, "07:30:00"),
    work_end_time: formatTimeSec(formData.work_end_time, "17:00:00"),
    break_start_time: formatTimeSec(formData.break_start_time, "11:30:00"),
    break_end_time: formatTimeSec(formData.break_end_time, "13:00:00"),
    late_grace_minutes: formData.late_grace_minutes?.trim() ? parseInt(formData.late_grace_minutes, 10) || 15 : 15,
    early_leave_grace_minutes: formData.early_leave_grace_minutes?.trim() ? parseInt(formData.early_leave_grace_minutes, 10) || 15 : 15,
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
    auto_checkout_time: formatTimeSec(formData.auto_checkout_time, "18:00:00"),
    is_auto_checkout_enabled: formData.is_auto_checkout_enabled ?? true,
  };

  return { targetBranchId, fullPayload };
}

export function useWorkSites(branchId?: string) {
  const [sites, setSites] = useState<WorkSite[]>([]);
  const [sitesLoading, setSitesLoading] = useState(false);
  const [currentView, setCurrentView] = useState<"table" | "create" | "edit" | "view">("table");
  const [selectedSite, setSelectedSite] = useState<WorkSite | null>(null);
  const [savingSite, setSavingSite] = useState(false);

  const fetchSites = useCallback(async () => {
    setSitesLoading(true);
    try { setSites(await api.get<WorkSite[]>(`/reference/work-locations${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`)); }
    catch (error) {
      console.error("Error fetching work sites:", error);
      toast(appUiText("Could not load sites"), error instanceof Error ? error.message : appUiText("Please try again."), "error");
    }
    finally { setSitesLoading(false); }
  }, [branchId]);

  useEffect(() => { fetchSites(); }, [fetchSites]);

  const openCreate = useCallback(() => { setSelectedSite(null); setCurrentView("create"); }, []);
  const openEdit = useCallback((site: WorkSite) => { setSelectedSite(site); setCurrentView("edit"); }, []);
  const openView = useCallback((site: WorkSite) => { setSelectedSite(site); setCurrentView("view"); }, []);
  const closeForm = useCallback(() => { setCurrentView("table"); setSelectedSite(null); }, []);

  const handleSubmitSite = async (formData: WorkSiteFormState) => {
    setSavingSite(true);
    try {
      const { targetBranchId, fullPayload } = buildSitePayload(formData, branchId);

      let targetSiteId = selectedSite?.id;
      if (selectedSite && (currentView === "edit" || currentView === "create")) {
        try { await api.put(`/reference/work-locations/${encodeURIComponent(selectedSite.id)}`, fullPayload); }
        catch (error) { setSavingSite(false); return toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Could not update site"), "error"); }
        toast(appUiText("Saved"), appUiText("\"{{value0}}\" updated successfully", { value0: (formData.name) }), "success");
      } else {
        const isFirst = sites.length === 0;
        try { const created = await api.post<WorkSite>("/reference/work-locations", { ...fullPayload, is_default: isFirst }); targetSiteId = created.id; }
        catch (error) { setSavingSite(false); return toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Could not create site"), "error"); }
        toast(appUiText("Created"), appUiText("\"{{value0}}\" created successfully", { value0: (formData.name) }), "success");
      }

      if (formData.additional_branch_ids && formData.additional_branch_ids.length > 0) {
        for (const addBranchId of formData.additional_branch_ids) {
          if (addBranchId !== targetBranchId) {
            await api.post("/reference/work-locations", { ...fullPayload, branch_id: addBranchId, is_default: false });
          }
        }
      }

      if (targetSiteId) {
        await api.put(`/reference/work-locations/${encodeURIComponent(targetSiteId)}`, { auto_checkout_time: formData.auto_checkout_time || "18:00", is_auto_checkout_enabled: formData.is_auto_checkout_enabled ?? true });
      }

      closeForm();
      await fetchSites();
    } catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Could not finish saving the site"), "error");
    } finally {
      setSavingSite(false);
    }
  };

  const handleToggleStatus = async (site: WorkSite) => {
    const nextStatus = site.status === "disabled" ? "active" : "disabled";
    try { await api.put(`/reference/work-locations/${encodeURIComponent(site.id)}`, { status: nextStatus }); }
    catch (error) { return toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to update status"), "error"); }
    toast(appUiText("Status Updated"), appUiText("\"{{value0}}\" is now {{value1}}", { value0: (site.name), value1: (nextStatus) }), "success");
    fetchSites();
  };

  const handleSetDefault = async (site: WorkSite) => {
    if (site.is_default) return;
    await api.post(`/reference/work-locations/${encodeURIComponent(site.id)}/default`, {});
    toast(appUiText("Updated"), appUiText("\"{{value0}}\" is now the default site", { value0: (site.name) }), "success");
    fetchSites();
  };

  const handleDeleteSite = async (site: WorkSite) => {
    if (!await confirmAction(appUiText("Delete site \"{{value0}}\"?", { value0: (site.name) }))) return;
    try { await api.delete(`/reference/work-locations/${encodeURIComponent(site.id)}`); }
    catch (error) { return toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Could not delete site"), "error"); }
    toast(appUiText("Deleted"), appUiText("\"{{value0}}\" has been deleted", { value0: (site.name) }), "success");
    fetchSites();
  };

  return {
    sites, sitesLoading, currentView, selectedSite, savingSite,
    openCreate, openEdit, openView, closeForm,
    handleSubmitSite, handleToggleStatus, handleSetDefault, handleDeleteSite,
  };
}
