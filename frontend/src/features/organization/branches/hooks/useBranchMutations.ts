import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { Branch, BranchFormState } from "../types";

interface UseBranchMutationsProps {
  canCreateBranch: boolean;
  isBranchAdmin: boolean;
  userBranchId: string | null | undefined;
  actorName: string;
  roleName: string;
  editingBranchId: string | null;
  loadBranches: () => Promise<void>;
  setShowAddModal: (open: boolean) => void;
  setEditingBranchId: (id: string | null) => void;
  selectedBranch: Branch | null;
  setSelectedBranch: React.Dispatch<React.SetStateAction<Branch | null>>;
}

export function useBranchMutations({
  canCreateBranch,
  isBranchAdmin,
  userBranchId,
  actorName,
  roleName,
  editingBranchId,
  loadBranches,
  setShowAddModal,
  setEditingBranchId,
  selectedBranch,
  setSelectedBranch,
}: UseBranchMutationsProps) {
  const [submitting, setSubmitting] = useState(false);

  const handleAddBranch = useCallback(
    async (form: BranchFormState) => {
      const buName = (form.company_name?.trim() || form.name?.trim() || "").trim();
      const buLocation = (form.physical_address?.trim() || form.location?.trim() || form.physical_city?.trim() || "Phnom Penh").trim();
      const buManager = (form.manager_name?.trim() || "").trim();

      if (!buName) {
        toast(appUiText("Missing BU Name"), appUiText("Please enter a Company / Business Unit name."), "error");
        return;
      }
      if (!buManager) {
        toast(appUiText("Missing Manager"), appUiText("Please specify a BU Manager name."), "error");
        return;
      }
      if (!editingBranchId && !canCreateBranch) {
        toast(appUiText("Access Denied"), appUiText("Only administrators can create new BUs."), "error");
        return;
      }
      if (editingBranchId && isBranchAdmin && userBranchId && editingBranchId !== userBranchId) {
        toast(appUiText("Access Denied"), appUiText("You can only manage your own BU."), "error");
        return;
      }
      setSubmitting(true);
      const latitude = form.latitude?.trim() ? Number(form.latitude) : null;
      const longitude = form.longitude?.trim() ? Number(form.longitude) : null;
      if (
        (latitude != null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
        (longitude != null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))
      ) {
        setSubmitting(false);
        toast(appUiText("Error"), appUiText("Enter valid latitude and longitude values before saving."), "error");
        return;
      }
      const geofence_radius_m = form.geofence_radius_m.trim() ? Number(form.geofence_radius_m) : 100;
      const work_start_time = form.work_start_time.trim() || null;
      const work_end_time = form.work_end_time.trim() || null;
      const late_grace_minutes = form.late_grace_minutes.trim() ? Math.max(0, parseInt(form.late_grace_minutes, 10) || 0) : 15;
      const early_leave_grace_minutes = form.early_leave_grace_minutes.trim() ? Math.max(0, parseInt(form.early_leave_grace_minutes, 10) || 0) : 15;
      const morning_check_in_start = form.morning_check_in_start?.trim() ? form.morning_check_in_start.trim() + ":00" : "06:00:00";
      const morning_check_in_end = form.morning_check_in_end?.trim() ? form.morning_check_in_end.trim() + ":00" : "09:00:00";
      const morning_check_out_start = form.morning_check_out_start?.trim() ? form.morning_check_out_start.trim() + ":00" : "10:00:00";
      const morning_check_out_end = form.morning_check_out_end?.trim() ? form.morning_check_out_end.trim() + ":00" : "12:00:00";
      const afternoon_check_in_start = form.afternoon_check_in_start?.trim() ? form.afternoon_check_in_start.trim() + ":00" : "12:00:00";
      const afternoon_check_in_end = form.afternoon_check_in_end?.trim() ? form.afternoon_check_in_end.trim() + ":00" : "14:00:00";
      const afternoon_check_out_start = form.afternoon_check_out_start?.trim() ? form.afternoon_check_out_start.trim() + ":00" : "16:00:00";
      const afternoon_check_out_end = form.afternoon_check_out_end?.trim() ? form.afternoon_check_out_end.trim() + ":00" : "18:00:00";
      let entityId: string | null = editingBranchId;

      const basePayload: Record<string, any> = {
        name: buName,
        location: buLocation,
        manager_name: buManager,
        status: form.status || "active",
        latitude,
        longitude,
        geofence_radius_m,
        work_start_time,
        work_end_time,
        late_grace_minutes,
        early_leave_grace_minutes,
        morning_check_in_start,
        morning_check_in_end,
        morning_check_out_start,
        morning_check_out_end,
        afternoon_check_in_start,
        afternoon_check_in_end,
        afternoon_check_out_start,
        afternoon_check_out_end,
      };

      const companyProfilePayload = {
        // 1. Company Info
        logo_url: form.logo_url?.trim() || null,
        company_name: form.company_name?.trim() || form.name.trim(),
        registration_no: form.registration_no?.trim() || null,
        vat_no: form.vat_no?.trim() || null,
        industry: form.industry?.trim() || null,
        currency: form.currency?.trim() || "USD",
        rounding_digit: parseInt(form.rounding_digit, 10) || 2,
        is_biometrics_enabled: Boolean(form.is_biometrics_enabled),

        // 2. Physical Address Info
        physical_address: form.physical_address?.trim() || form.location.trim() || null,
        physical_city: form.physical_city?.trim() || "Phnom Penh",
        physical_province: form.physical_province?.trim() || null,
        physical_postal_code: form.physical_postal_code?.trim() || null,
        physical_country: form.physical_country?.trim() || "Cambodia",

        // 3. Mailing Address Info
        mailing_address: form.mailing_address?.trim() || null,
        mailing_city: form.mailing_city?.trim() || "Phnom Penh",
        mailing_province: form.mailing_province?.trim() || null,
        mailing_postal_code: form.mailing_postal_code?.trim() || null,
        mailing_country: form.mailing_country?.trim() || "Cambodia",

        // 4. Contact Info
        phone_number: form.phone_number?.trim() || null,
        email: form.email?.trim() || null,
        website: form.website?.trim() || null,

        // 5. Legal Info
        legal_tax_number: form.legal_tax_number?.trim() || null,
        legal_name: form.legal_name?.trim() || null,
        legal_business_activity: form.legal_business_activity?.trim() || null,
        legal_address: form.legal_address?.trim() || null,
        legal_phone_number: form.legal_phone_number?.trim() || null,
        legal_email: form.legal_email?.trim() || null,
      };

      if (editingBranchId) {
        // Try updating full payload with company profile columns
        try { await api.put(`/reference/branches/${encodeURIComponent(editingBranchId)}/profile`, { ...basePayload, company_name: buName, ...companyProfilePayload }); }
        catch (error) { toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to update BU"), "error"); setSubmitting(false); return; }
      } else {
        // Try inserting full payload
        try { const created = await api.post<{id:string}>("/reference/branches", { ...basePayload, company_name: buName, ...companyProfilePayload }); entityId = created.id; }
        catch (error) { toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to create BU"), "error"); setSubmitting(false); return; }
      }

      // Sync company profile in system_settings for rock-solid persistence
      if (entityId) {
        try {
          await api.put(`/reference/branches/${encodeURIComponent(entityId)}/profile`, companyProfilePayload);
        } catch (_err) {
          // ignore background sync errors
        }
      }

      await logActivity({
        module: "branches",
        action: editingBranchId ? "updated" : "created",
        entityType: "branch",
        entityId: entityId || undefined,
        actorName,
        actorRole: roleName,
        description: `${editingBranchId ? "Updated" : "Created"} BU "${form.name}" in ${form.location}`,
      });

      setSubmitting(false);
      setShowAddModal(false);
      setEditingBranchId(null);
      await loadBranches();
      toast(appUiText("Success"), editingBranchId ? appUiText("BU updated successfully") : appUiText("BU created successfully"), "success");
    },
    [canCreateBranch, editingBranchId, isBranchAdmin, userBranchId, actorName, roleName, loadBranches, setShowAddModal, setEditingBranchId]
  );

  const toggleBranchStatus = useCallback(
    async (branch: Branch) => {
      const nextStatus = branch.status === "active" ? "inactive" : "active";
      try { await api.put(`/reference/branches/${encodeURIComponent(branch.id)}/profile`, { status: nextStatus }); }
      catch (error) {
        toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to update BU status"), "error");
        return;
      }
      await logActivity({
        module: "branches",
        action: "updated",
        entityType: "branch",
        entityId: branch.id,
        actorName,
        actorRole: roleName,
        description: `Changed BU "${branch.name}" status from ${branch.status} to ${nextStatus}`,
      });
      if (selectedBranch?.id === branch.id) {
        setSelectedBranch({ ...selectedBranch, status: nextStatus });
      }
      await loadBranches();
      toast(appUiText("Status updated"), appUiText("BU \"{{value0}}\" is now {{value1}}", { value0: (branch.name), value1: (nextStatus) }), "success");
    },
    [actorName, roleName, selectedBranch, setSelectedBranch, loadBranches]
  );

  const handleDeleteBranch = useCallback(
    async (branch: Branch) => {
      if (!await confirmAction(appUiText("Are you sure you want to move BU \"{{value0}}\" to Recycle Bin?", { value0: (branch.name) }))) return;
      try { await api.delete(`/reference/branches/${encodeURIComponent(branch.id)}`); }
      catch (error) {
        toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to delete BU"), "error");
        return;
      }
      await logActivity({
        module: "branches",
        action: "deleted",
        entityType: "branch",
        entityId: branch.id,
        actorName,
        actorRole: roleName,
        description: `Moved branch "${branch.name}" to Recycle Bin`,
      });
      setSelectedBranch(null);
      await loadBranches();
      toast(appUiText("Success"), appUiText("Branch \"{{value0}}\" moved to Recycle Bin", { value0: (branch.name) }), "success");
    },
    [actorName, roleName, setSelectedBranch, loadBranches]
  );

  return {
    submitting,
    handleAddBranch,
    toggleBranchStatus,
    handleDeleteBranch,
  };
}
