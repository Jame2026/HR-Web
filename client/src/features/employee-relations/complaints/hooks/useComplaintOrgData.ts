import { useState, useEffect } from "react";
import { DEPARTMENTS } from "@/features/workforce/employees/constants";
import { asResult } from "@/features/workforce/onboarding/services/lookups";
import { api } from "@/shared/lib/apiClient";

export function useComplaintOrgData(branchId?: string | null) {
  const [buDepartments, setBuDepartments] = useState<string[]>(DEPARTMENTS);
  const [buDivisions, setBuDivisions] = useState<string[]>([
    "IT Division",
    "HR Division",
    "Finance Division",
    "Operations Division",
    "Executive",
  ]);

  useEffect(() => {
    let cancelled = false;

    // Load divisions from Org page table
    asResult(api.get<any[]>("/reference/divisions"))
      .then(({ data }) => {
        if (!cancelled && data && data.length > 0) {
          const divs = Array.from(new Set(data.map((d) => d.name).filter(Boolean)));
          if (divs.length > 0) setBuDivisions(divs);
        }
      });

    // Load departments from Org page table
    asResult(api.get<any[]>("/reference/departments"))
      .then(({ data }) => {
        if (!cancelled && data && data.length > 0) {
          const depts = Array.from(new Set([...data.map((d) => d.name).filter(Boolean), ...DEPARTMENTS]));
          if (depts.length > 0) setBuDepartments(depts);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [branchId]);

  return { buDepartments, buDivisions };
}
