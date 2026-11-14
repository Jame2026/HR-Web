import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { BenefitPlan, Enrollment } from "../types";
import { recordTable } from "@/shared/api/recordTable";

interface UseBenefitsEnrollmentMutationsProps {
  canManage: boolean;
  saving: boolean;
  setSaving: React.Dispatch<React.SetStateAction<boolean>>;
  plans: BenefitPlan[];
  actorName: string;
  actorRole: string;
  loadData: () => Promise<void>;
  setEnrollModal: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useBenefitsEnrollmentMutations({
  canManage,
  saving,
  setSaving,
  plans,
  actorName,
  actorRole,
  loadData,
  setEnrollModal,
}: UseBenefitsEnrollmentMutationsProps) {
  const toggleEnrollmentStatus = useCallback(async (enr: Enrollment) => {
    if (!canManage) return;
    const nextStatus = enr.status === "enrolled" ? "opted_out" : "enrolled";
    const { error } = await recordTable("benefit_enrollments").update({ status: nextStatus }).eq("id", enr.id);

    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to update enrollment status"), "error");
      return;
    }

    toast(
      nextStatus === "enrolled" ? appUiText("Enrolled") : appUiText("Opted Out"),
      appUiText("{{value0}} is now {{value1}}.", { value0: (enr.employees?.first_name || "Employee"), value1: (nextStatus.replace("_", " ")) }),
      "success"
    );
    logActivity({
      module: "benefits",
      action: "updated",
      entityType: "benefit_enrollment",
      entityId: enr.id,
      actorName,
      actorRole,
      description: `Changed enrollment of ${enr.employees?.first_name} to ${nextStatus}`,
    });
    loadData();
  }, [canManage, actorName, actorRole, loadData]);

  const handleBatchEnroll = useCallback(async (planId: string, employeeIds: string[]) => {
    if (!canManage || !planId || employeeIds.length === 0 || saving) return false;
    setSaving(true);

    const rows = employeeIds.map((empId) => ({
      plan_id: planId,
      employee_id: empId,
      status: "enrolled",
    }));

    const { error } = await recordTable("benefit_enrollments").insert(rows).select();
    setSaving(false);

    if (error) {
      toast(appUiText("Error"), error.message || appUiText("Failed to enroll employees"), "error");
      return false;
    }

    const selectedPlanName = plans.find((p) => p.id === planId)?.name || "Plan";
    toast(appUiText("Enrolled Successfully"), appUiText("{{value0}} employees enrolled into {{value1}}.", { value0: (employeeIds.length), value1: (selectedPlanName) }), "success");
    logActivity({
      module: "benefits",
      action: "created",
      entityType: "benefit_enrollment",
      actorName,
      actorRole,
      description: `Enrolled ${employeeIds.length} employees into ${selectedPlanName}`,
    });

    setEnrollModal(false);
    loadData();
    return true;
  }, [canManage, saving, setSaving, plans, actorName, actorRole, setEnrollModal, loadData]);

  return { toggleEnrollmentStatus, handleBatchEnroll };
}
