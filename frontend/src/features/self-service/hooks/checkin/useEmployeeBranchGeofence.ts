import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { BranchGeofence } from "../../types";
import { readSessionSnapshot, writeSessionSnapshot } from "@/shared/lib/sessionSnapshot";

type SiteSnapshot = { branch: BranchGeofence | null; defaultWorkLocationId: string | null };

const siteSnapshotKey = (employeeId: string) => `site:${employeeId}`;

/** The employee's site (default work location) or branch: geofence, hours and grace, from GET /attendance/my-site. */
export function useEmployeeBranchGeofence(employeeId: string) {
  const [initialSnapshot] = useState(() =>
    employeeId ? readSessionSnapshot<SiteSnapshot>(siteSnapshotKey(employeeId)) : undefined
  );
  const [branch, setBranch] = useState<BranchGeofence | null>(() => initialSnapshot?.branch ?? null);
  const [branchLoading, setBranchLoading] = useState(() => !initialSnapshot);
  const [defaultWorkLocationId, setDefaultWorkLocationId] = useState<string | null>(
    () => initialSnapshot?.defaultWorkLocationId ?? null
  );

  useEffect(() => {
    if (!employeeId) return;
    let cancelled = false;
    const cached = readSessionSnapshot<SiteSnapshot>(siteSnapshotKey(employeeId));
    if (cached) {
      setBranch(cached.branch);
      setDefaultWorkLocationId(cached.defaultWorkLocationId);
      setBranchLoading(false);
    } else {
      setBranchLoading(true);
    }
    api.get<{ site: BranchGeofence | null; defaultWorkLocationId: string | null }>("/attendance/my-site")
      .then((data) => {
        const next: SiteSnapshot = {
          branch: data?.site ?? null,
          defaultWorkLocationId: data?.defaultWorkLocationId ?? null,
        };
        writeSessionSnapshot(siteSnapshotKey(employeeId), next);
        if (cancelled) return;
        setBranch(next.branch);
        setDefaultWorkLocationId(next.defaultWorkLocationId);
      })
      .catch(() => {
        if (cancelled || cached) return;
        setBranch(null);
        setDefaultWorkLocationId(null);
      })
      .finally(() => {
        if (!cancelled) setBranchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [employeeId]);

  return { branch, branchLoading, defaultWorkLocationId };
}
