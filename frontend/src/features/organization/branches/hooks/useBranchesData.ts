import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Branch } from "../types";

interface BranchDirectory {
  branches: Branch[];
  employeeCounts: Array<{ branch_id: string | null; count: number }>;
  deviceBranchIds: Array<string | null>;
  profiles: Array<{ key: string; value: string | null }>;
}

export function useBranchesData() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);
  const requestController = useRef<AbortController | null>(null);

  const loadBranches = useCallback(async () => {
    const currentRequest = ++requestId.current;
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    try {
      const data = await api.get<BranchDirectory>("/organization/branches", { signal: controller.signal });
      if (currentRequest !== requestId.current) return;
      const branchesList = data.branches;
      const deviceBranchSet = new Set(data.deviceBranchIds.filter((id): id is string => Boolean(id)));

      // Parse backup profile settings from system_settings
      const profileMap: Record<string, any> = {};
      if (data.profiles) {
        for (const item of data.profiles) {
          try {
            const branchId = item.key.replace("bu_profile_", "");
            profileMap[branchId] = JSON.parse(item.value || "{}");
          } catch (_e) {
            // ignore corrupted JSON
          }
        }
      }

      // Map actual employees count per branch from the employees table
      const countMap: Record<string, number> = {};
      for (const row of data.employeeCounts) {
        if (row.branch_id) countMap[row.branch_id] = row.count;
      }

      const calculatedBranches = branchesList.map((branch) => {
        const profile = profileMap[branch.id] || {};
        const hasRegisteredDevices = deviceBranchSet.has(branch.id);
        const isBioEnabled =
          branch.is_biometrics_enabled === true ||
          profile.is_biometrics_enabled === true ||
          (branch.is_biometrics_enabled !== false && profile.is_biometrics_enabled !== false && hasRegisteredDevices);

        return {
          ...branch,
          manager_name: branch.manager_name || "",
          // 1. Company Info
          logo_url: branch.logo_url ?? profile.logo_url ?? null,
          company_name: branch.company_name ?? profile.company_name ?? branch.name ?? null,
          registration_no: branch.registration_no ?? profile.registration_no ?? null,
          vat_no: branch.vat_no ?? profile.vat_no ?? null,
          industry: branch.industry ?? profile.industry ?? null,
          currency: branch.currency ?? profile.currency ?? "USD",
          rounding_digit: branch.rounding_digit ?? profile.rounding_digit ?? 2,
          is_biometrics_enabled: isBioEnabled,

          // 2. Physical Address Info
          physical_address: branch.physical_address ?? profile.physical_address ?? branch.location ?? null,
          physical_city: branch.physical_city ?? profile.physical_city ?? "Phnom Penh",
          physical_province: branch.physical_province ?? profile.physical_province ?? null,
          physical_postal_code: branch.physical_postal_code ?? profile.physical_postal_code ?? null,
          physical_country: branch.physical_country ?? profile.physical_country ?? "Cambodia",

          // 3. Mailing Address Info
          mailing_address: branch.mailing_address ?? profile.mailing_address ?? branch.physical_address ?? branch.location ?? null,
          mailing_city: branch.mailing_city ?? profile.mailing_city ?? "Phnom Penh",
          mailing_province: branch.mailing_province ?? profile.mailing_province ?? null,
          mailing_postal_code: branch.mailing_postal_code ?? profile.mailing_postal_code ?? null,
          mailing_country: branch.mailing_country ?? profile.mailing_country ?? "Cambodia",

          // 4. Contact Info
          phone_number: branch.phone_number ?? profile.phone_number ?? null,
          email: branch.email ?? profile.email ?? null,
          website: branch.website ?? profile.website ?? null,

          // 5. Legal Info
          legal_tax_number: branch.legal_tax_number ?? profile.legal_tax_number ?? null,
          legal_name: branch.legal_name ?? profile.legal_name ?? null,
          legal_business_activity: branch.legal_business_activity ?? profile.legal_business_activity ?? null,
          legal_address: branch.legal_address ?? profile.legal_address ?? null,
          legal_phone_number: branch.legal_phone_number ?? profile.legal_phone_number ?? null,
          legal_email: branch.legal_email ?? profile.legal_email ?? null,

          employee_count: countMap[branch.id] ?? 0,
        };
      });

      // Sort by employee count descending, then by name
      calculatedBranches.sort(
        (a, b) => (b.employee_count - a.employee_count) || a.name.localeCompare(b.name)
      );

      setBranches(calculatedBranches);
    } catch (error) {
      if (currentRequest !== requestId.current || controller.signal.aborted) return;
      setBranches([]);
      toast(appUiText("Could not load branches"), error instanceof Error ? error.message : appUiText("Please try again."), "error");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBranches();
    const refreshVisible = () => {
      if (document.visibilityState === "visible") void loadBranches();
    };
    const interval = window.setInterval(refreshVisible, 45000);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshVisible);
      requestId.current += 1;
      requestController.current?.abort();
    };
  }, [loadBranches]);

  return {
    branches,
    setBranches,
    loading,
    loadBranches,
  };
}
