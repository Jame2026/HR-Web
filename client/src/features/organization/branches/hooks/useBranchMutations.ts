import { useState, useCallback } from "react";
<<<<<<< HEAD
import { api } from "@/shared/lib/apiClient";
=======
import { organizationMutation } from "../services/organizationApi";
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
import { toast } from "@/components/Toast";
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
        toast("Missing BU Name", "Please enter a Company / Business Unit name.", "error");
        return;
      }
      if (!buManager) {
        toast("Missing Manager", "Please specify a BU Manager name.", "error");
        return;
      }
      if (!editingBranchId && !canCreateBranch) {
        toast("Access Denied", "Only administrators can create new BUs.", "error");
        return;
      }
      if (editingBranchId && isBranchAdmin && userBranchId && editingBranchId !== userBranchId) {
        toast("Access Denied", "You can only manage your own BU.", "error");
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
        toast("Error", "Enter valid latitude and longitude values before saving.", "error");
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


      const basePayload = {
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

<<<<<<< HEAD
      if (editingBranchId) {
        // Try updating full payload with company profile columns
        try { await api.patch(`/reference/branches/${encodeURIComponent(editingBranchId)}/profile`, { ...basePayload, company_name: buName, ...companyProfilePayload }); }
        catch (error) { toast("Error", error instanceof Error ? error.message : "Failed to update BU", "error"); setSubmitting(false); return; }
      } else {
        // Try inserting full payload
        try { const created = await api.post<{id:string}>("/reference/branches", { ...basePayload, company_name: buName, ...companyProfilePayload }); entityId = created.id; }
        catch (error) { toast("Error", error instanceof Error ? error.message : "Failed to create BU", "error"); setSubmitting(false); return; }
      }

      // Sync company profile in system_settings for rock-solid persistence
      if (entityId) {
        try {
          await api.patch(`/reference/branches/${encodeURIComponent(entityId)}/profile`, companyProfilePayload);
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

=======
      try {
        if (editingBranchId) {
          await organizationMutation("patch", `/organization/branches/${editingBranchId}`, { ...basePayload, ...companyProfilePayload });
        } else {
          await organizationMutation("post", "/organization/branches", { ...basePayload, ...companyProfilePayload });
        }
      } catch (error) {
        toast("Save Failed", error instanceof Error ? error.message : "Could not save business unit", "error");
        return;
      } finally {
        setSubmitting(false);
      }

>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
      setSubmitting(false);
      setShowAddModal(false);
      setEditingBranchId(null);
      await loadBranches();
      toast("Success", editingBranchId ? "BU updated successfully" : "BU created successfully", "success");
    },
    [canCreateBranch, editingBranchId, isBranchAdmin, userBranchId, loadBranches, setShowAddModal, setEditingBranchId]
  );

  const toggleBranchStatus = useCallback(
    async (branch: Branch) => {
      const nextStatus = branch.status === "active" ? "inactive" : "active";
<<<<<<< HEAD
      try { await api.patch(`/reference/branches/${encodeURIComponent(branch.id)}/profile`, { status: nextStatus }); }
      catch (error) {
        toast("Error", error instanceof Error ? error.message : "Failed to update BU status", "error");
=======
      try {
        await organizationMutation("patch", `/organization/branches/${branch.id}`, { status: nextStatus });
      } catch (error) {
        toast("Update Failed", error instanceof Error ? error.message : "Could not update business unit", "error");
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
        return;
      }
      if (selectedBranch?.id === branch.id) {
        setSelectedBranch({ ...selectedBranch, status: nextStatus });
      }
      await loadBranches();
      toast("Status updated", `BU "${branch.name}" is now ${nextStatus}`, "success");
    },
    [selectedBranch, setSelectedBranch, loadBranches]
  );

  const handleDeleteBranch = useCallback(
    async (branch: Branch) => {
      if (!confirm(`Are you sure you want to move BU "${branch.name}" to Recycle Bin?`)) return;
<<<<<<< HEAD
      try { await api.delete(`/reference/branches/${encodeURIComponent(branch.id)}`); }
      catch (error) {
        toast("Error", error instanceof Error ? error.message : "Failed to delete BU", "error");
=======
      try {
        await organizationMutation("delete", `/organization/branches/${branch.id}`);
      } catch (error) {
        toast("Delete Failed", error instanceof Error ? error.message : "Could not delete business unit", "error");
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
        return;
      }
      setSelectedBranch(null);
      await loadBranches();
      toast("Success", `Branch "${branch.name}" moved to Recycle Bin`, "success");
    },
    [setSelectedBranch, loadBranches]
  );

  return {
    submitting,
    handleAddBranch,
    toggleBranchStatus,
    handleDeleteBranch,
  };
}
