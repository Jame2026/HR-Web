import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { uploadFileToS3 } from "@/lib/s3-storage";
import type { ExitFormState } from "../types";
import { recordTable } from "@/shared/api/recordTable";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

interface UseExitMutationsProps {
  loadData: () => Promise<void>;
  actorName: string;
  actorRole: string;
}

function formatExitPayload(form: ExitFormState, actorName?: string) {
  const extraMeta = {
    is_blacklisted: Boolean(form.is_blacklisted),
    remark: form.remark?.trim() || null,
    contract_type: form.contract_type?.trim() || null,
    severance_pay_info: form.severance_pay_info || null,
  };
  const encodedReason = `[EXIT_META:${JSON.stringify(extraMeta)}]${form.reason_description.trim() || ""}`;

  const fallback: any = {
    exit_type: form.exit_type,
    last_working_day: form.last_working_day,
    reason_type: form.reason_type,
    reason_description: encodedReason,
    document_url: form.document_url.trim() || null,
    document_name: form.document_name.trim() || null,
  };
  if (actorName) {
    fallback.employee_id = form.employee_id;
    fallback.recorded_by = actorName;
    fallback.status = "active";
  }

  const full = {
    ...fallback,
    is_blacklisted: Boolean(form.is_blacklisted),
    remark: form.remark?.trim() || null,
    contract_type: form.contract_type?.trim() || null,
    severance_pay_info: form.severance_pay_info || null,
    severance_amount: form.severance_pay_info?.total_amount || 0,
  };

  return { full, fallback };
}

export function useExitMutations({ loadData, actorName, actorRole }: UseExitMutationsProps) {
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // ── Create ──────────────────────────────────────────────────────────────
  const createExit = useCallback(async (form: ExitFormState): Promise<boolean> => {
    if (!form.employee_id || !form.last_working_day) {
      toast(appUiText("Validation Error"), appUiText("Employee and Last Working Day are required."), "error");
      return false;
    }
    setSaving(true);
    const { full, fallback } = formatExitPayload(form, actorName);

    let { error } = await recordTable("employee_exits").insert(full);
    if (error && error.message?.includes("column")) {
      const fallbackRes = await recordTable("employee_exits").insert(fallback);
      error = fallbackRes.error;
    }

    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to record exit."), "error");
      setSaving(false);
      return false;
    }

    await asResult(api.post(`/employees/${encodeURIComponent(form.employee_id)}/status`, { status: "inactive" }));

    toast(appUiText("Exit Recorded"), appUiText("Employee exit requirement form saved successfully."), "success");
    logActivity({
      module: "exit",
      action: "created",
      entityType: "employee_exit",
      actorName,
      actorRole,
      description: `Recorded exit for employee ${form.employee_id} (${form.exit_type})`,
    });

    await loadData();
    setSaving(false);
    return true;
  }, [actorName, actorRole, loadData]);

  // ── Update ──────────────────────────────────────────────────────────────
  const updateExit = useCallback(async (id: string, form: ExitFormState): Promise<boolean> => {
    setSaving(true);
    const { full, fallback } = formatExitPayload(form);

    let { error } = await recordTable("employee_exits").update(full).eq("id", id);
    if (error && error.message?.includes("column")) {
      const fallbackRes = await recordTable("employee_exits").update(fallback).eq("id", id);
      error = fallbackRes.error;
    }

    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to update exit record."), "error");
      setSaving(false);
      return false;
    }
    toast(appUiText("Updated"), appUiText("Exit record updated successfully."), "success");
    logActivity({
      module: "exit",
      action: "updated",
      entityType: "employee_exit",
      entityId: id,
      actorName,
      actorRole,
      description: `Updated exit record ${id}`,
    });
    await loadData();
    setSaving(false);
    return true;
  }, [actorName, actorRole, loadData]);


  // ── Delete ──────────────────────────────────────────────────────────────
  const deleteExit = useCallback(async (id: string): Promise<void> => {
    // 1. Fetch employee_id before deleting so we can reactivate them if appropriate
    // The exits list cannot be filtered by id, so read the single record instead.
    const { data: exitRow, error: lookupError } = await asResult(
        api.get<{ employee_id: string | null }>(`/hr/exits/${encodeURIComponent(id)}`),
    );
    if (lookupError) {
        toast(appUiText("Error"), lookupError.message || appUiText("Failed to delete exit record."), "error");
        return;
    }

    // 2. Delete record (or fallback to status: cancelled)
    let { error } = await recordTable("employee_exits").delete().eq("id", id);
    if (error) {
      const fallback = await recordTable("employee_exits").update({ status: "cancelled" }).eq("id", id);
      error = fallback.error;
    }

    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to delete exit record."), "error");
      return;
    }

    // 3. Reactivate employee if they don't have other active exits
    let statusError: { message: string } | null = null;
    if (exitRow?.employee_id) {
      const { data: otherExits, error: otherExitsError } = await recordTable("employee_exits")
        .select("id")
        .eq("employee_id", exitRow.employee_id)
        .neq("id", id)
        .neq("status", "cancelled");

      statusError = otherExitsError;
      if (!otherExitsError && !otherExits?.length) {
        ({ error: statusError } = await asResult(
            api.post(`/employees/${encodeURIComponent(exitRow.employee_id)}/status`, { status: "active" }),
        ));
      }
    }

    if (statusError) {
        toast(
            appUiText("Error"),
            appUiText("Exit record removed, but the employee could not be set back to active. Update their status manually."),
            "error",
        );
    } else {
        toast(appUiText("Deleted"), appUiText("Exit record removed successfully."), "success");
    }
    logActivity({
      module: "exit",
      action: "deleted",
      entityType: "employee_exit",
      entityId: id,
      actorName,
      actorRole,
      description: `Deleted exit record ${id}`,
    });
    await loadData();
  }, [actorName, actorRole, loadData]);

  // ── File upload (Strictly AWS S3) ────────────────────────────────────
  const uploadDocument = useCallback(async (file: File, employeeId?: string | null): Promise<{ url: string; name: string } | null> => {
    try {
      const res = await uploadFileToS3(file, { purpose: "exit", ownerId: employeeId });
      return { url: res.url, name: file.name };
    } catch (s3Err: any) {
      console.error("AWS S3 upload error:", s3Err);
      toast(appUiText("Upload Failed"), s3Err?.message || appUiText("Failed to upload document to AWS S3."), "error");
      return null;
    }
  }, []);

  return {
    saving,
    editingId,
    setEditingId,
    createExit,
    updateExit,
    deleteExit,
    uploadDocument,
  };
}
