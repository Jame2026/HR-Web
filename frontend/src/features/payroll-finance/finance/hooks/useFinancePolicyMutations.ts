import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { BranchFinancePolicy } from "../types";
import { recordTable } from "@/shared/api/recordTable";

interface UseFinancePolicyMutationsProps {
  actorName: string;
  actorRole: string;
  targetBranch?: string | null;
  loadData: () => Promise<void>;
  setBranchPolicy: React.Dispatch<React.SetStateAction<BranchFinancePolicy | null>>;
}

export function useFinancePolicyMutations({
  actorName,
  actorRole,
  targetBranch,
  loadData,
  setBranchPolicy,
}: UseFinancePolicyMutationsProps) {
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const handleSavePolicy = useCallback(
    async (policyData: Partial<BranchFinancePolicy>) => {
      if (!targetBranch) {
        toast(appUiText("Error"), appUiText("Please select a specific branch first"), "error");
        return;
      }
      setSavingPolicy(true);

      const payload = {
        branch_id: targetBranch,
        monthly_budget_limit: policyData.monthly_budget_limit,
        auto_approve_threshold: policyData.auto_approve_threshold,
        receipt_required_above: policyData.receipt_required_above,
        currency: policyData.currency || "USD",
        require_two_approvers_above: policyData.require_two_approvers_above,
        allowed_categories: policyData.allowed_categories || [],
        policy_notes: policyData.policy_notes || null,
        updated_by: actorName,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await recordTable("branch_finance_policies")
        .upsert(payload, { onConflict: "branch_id" })
        .select()
        .single();

      setSavingPolicy(false);
      if (error) {
        toast(appUiText("Error"), error.message || appUiText("Failed to update financial policy"), "error");
        return;
      }

      setBranchPolicy(data as BranchFinancePolicy);
      setPolicyModalOpen(false);
      toast(appUiText("Policy Saved"), appUiText("Branch financial controls and limits updated."), "success");
      logActivity({
        module: "finance",
        action: "updated",
        entityType: "branch_finance_policy",
        actorName,
        actorRole,
        description: `Updated financial controls and budget policies for branch`,
      });
      loadData();
    },
    [targetBranch, actorName, actorRole, loadData, setBranchPolicy]
  );

  return {
    policyModalOpen,
    setPolicyModalOpen,
    savingPolicy,
    handleSavePolicy,
  };
}
