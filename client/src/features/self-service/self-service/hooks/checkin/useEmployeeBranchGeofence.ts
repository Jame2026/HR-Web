import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { BranchGeofence } from "../../types";

/** The employee's site (default work location) or branch: geofence, hours and grace, from GET /attendance/my-site. */
export function useEmployeeBranchGeofence(employeeId: string) {
  const [branch, setBranch] = useState<BranchGeofence | null>(null);
  const [branchLoading, setBranchLoading] = useState(true);
  const [defaultWorkLocationId, setDefaultWorkLocationId] = useState<string | null>(null);

  useEffect(() => {
    if (!employeeId) return;
    setBranchLoading(true);
    api.get<{ site: BranchGeofence | null; defaultWorkLocationId: string | null }>("/attendance/my-site")
      .then((data) => {
        setBranch(data?.site ?? null);
        setDefaultWorkLocationId(data?.defaultWorkLocationId ?? null);
      })
      .catch(() => {
        setBranch(null);
        setDefaultWorkLocationId(null);
      })
      .finally(() => setBranchLoading(false));
  }, [employeeId]);

  return { branch, branchLoading, defaultWorkLocationId };
}
