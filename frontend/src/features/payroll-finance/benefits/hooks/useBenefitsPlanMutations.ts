import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { BenefitPlan, PlanFormState } from "../types";
import { recordTable } from "@/shared/api/recordTable";

const VALID_PLAN_TYPES = ["health", "dental", "retirement", "wellness", "commuter", "parental"] as const;

interface UseBenefitsPlanMutationsProps {
  canManage: boolean;
  saving: boolean;
  setSaving: React.Dispatch<React.SetStateAction<boolean>>;
  actorName: string;
  actorRole: string;
  loadData: () => Promise<void>;
  setSelectedPlan: React.Dispatch<React.SetStateAction<BenefitPlan | null>>;
  setEditingPlan: React.Dispatch<React.SetStateAction<BenefitPlan | null>>;
  setPlanModal: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useBenefitsPlanMutations({
  canManage,
  saving,
  setSaving,
  actorName,
  actorRole,
  loadData,
  setSelectedPlan,
  setEditingPlan,
  setPlanModal,
}: UseBenefitsPlanMutationsProps) {
  const handleCreatePlan = useCallback(async (form: PlanFormState) => {
    if (!canManage || !form.name.trim() || saving) return false;
    setSaving(true);

    // Sanitize type — if stale/invalid value is in state, fall back to 'health'
    const safeType = VALID_PLAN_TYPES.includes(form.type as any) ? form.type : "health";

    const payload = {
      name: form.name.trim(),
      provider: form.provider.trim(),
      type: safeType,
      coverage_amount: Number(form.coverage_amount) || 0,
      employee_contribution: Number(form.employee_contribution) || 0,
      eligible_count: Number(form.eligible_count) || 0,
      status: form.status,
      description: form.description.trim(),
    };

    console.log("[BenefitPlan] Inserting payload:", JSON.stringify(payload));
    const { error } = await recordTable("benefit_plans").insert(payload);
    setSaving(false);

    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to create benefit plan"), "error");
      return false;
    }

    toast(appUiText("Plan Created"), appUiText("\"{{value0}}\" has been published.", { value0: (form.name) }), "success");
    logActivity({
      module: "benefits",
      action: "created",
      entityType: "benefit_plan",
      actorName,
      actorRole,
      description: `Created benefit plan "${form.name}"`,
    });

    setPlanModal(false);
    loadData();
    return true;
  }, [canManage, saving, setSaving, actorName, actorRole, setPlanModal, loadData]);

  const handleSavePlanEdit = useCallback(async (form: PlanFormState, editingPlan: BenefitPlan) => {
    if (!canManage || !editingPlan || !form.name.trim() || saving) return false;
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      provider: form.provider.trim(),
      type: form.type,
      coverage_amount: Number(form.coverage_amount) || 0,
      employee_contribution: Number(form.employee_contribution) || 0,
      eligible_count: Number(form.eligible_count) || 0,
      status: form.status,
      description: form.description.trim(),
    };

    const { error } = await recordTable("benefit_plans").update(payload).eq("id", editingPlan.id);
    setSaving(false);

    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to update benefit plan"), "error");
      return false;
    }

    toast(appUiText("Plan Updated"), appUiText("\"{{value0}}\" was updated successfully.", { value0: (form.name) }), "success");
    logActivity({
      module: "benefits",
      action: "updated",
      entityType: "benefit_plan",
      entityId: editingPlan.id,
      actorName,
      actorRole,
      description: `Updated benefit plan "${form.name}"`,
    });

    setEditingPlan(null);
    setSelectedPlan((prev) => (prev?.id === editingPlan.id ? { ...prev, ...payload } : prev));
    loadData();
    return true;
  }, [canManage, saving, setSaving, actorName, actorRole, setEditingPlan, setSelectedPlan, loadData]);

  const handleDeletePlan = useCallback(async (p: BenefitPlan) => {
    if (!canManage) return;
    if (!await confirmAction(appUiText("Delete benefit plan \"{{value0}}\"? Active enrollments will be affected.", { value0: (p.name) }))) return;

    const { error } = await recordTable("benefit_plans").delete().eq("id", p.id);
    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to delete plan"), "error");
      return;
    }

    toast(appUiText("Plan Deleted"), appUiText("\"{{value0}}\" was removed.", { value0: (p.name) }), "success");
    logActivity({
      module: "benefits",
      action: "deleted",
      entityType: "benefit_plan",
      entityId: p.id,
      actorName,
      actorRole,
      description: `Deleted benefit plan "${p.name}"`,
    });

    setSelectedPlan((prev) => (prev?.id === p.id ? null : prev));
    setEditingPlan(null);
    loadData();
  }, [canManage, actorName, actorRole, setSelectedPlan, setEditingPlan, loadData]);

  return { handleCreatePlan, handleSavePlanEdit, handleDeletePlan };
}
