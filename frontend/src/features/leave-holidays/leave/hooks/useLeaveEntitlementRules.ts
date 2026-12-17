import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { LeaveEntitlementRule } from "../services/leaveEntitlementRuleService";

export function useLeaveEntitlementRules(): LeaveEntitlementRule[] {
  const [rules, setRules] = useState<LeaveEntitlementRule[]>([]);

  useEffect(() => {
    let cancelled = false;
    api.get<LeaveEntitlementRule[]>("/reference/leave-entitlement-rules")
      .then((loaded) => {
        if (!cancelled) setRules(loaded.filter((rule) => rule.status === "Active"));
      })
      .catch((error) => {
        console.error("Failed to load leave entitlement rules:", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return rules;
}
