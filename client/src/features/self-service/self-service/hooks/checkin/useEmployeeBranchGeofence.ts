import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import type { BranchGeofence } from "../../types";
import { getSynchronousCurrentUserEmployee } from "@/services/currentUserEmployee";

export function useEmployeeBranchGeofence(employeeId: string) {
  const [branch, setBranch] = useState<BranchGeofence | null>(null);
  const [branchLoading, setBranchLoading] = useState(true);
  const [defaultWorkLocationId, setDefaultWorkLocationId] = useState<string | null>(null);

  useEffect(() => {
    if (!employeeId) return;
    setBranchLoading(true);
    (async () => {
      const cached = getSynchronousCurrentUserEmployee();
      let empData: any = null;
      if (cached?.id === employeeId && (cached.branches || cached.work_locations)) {
        empData = cached;
      } else {
        const { data } = await supabase
          .from("employees")
          .select(`
            branch_id, default_work_location_id,
            branches(id, name, location, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, break_start_time, break_end_time, late_grace_minutes, early_leave_grace_minutes, is_four_punch_enabled),
            work_locations:default_work_location_id(id, name, description, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, break_start_time, break_end_time, late_grace_minutes, early_leave_grace_minutes, is_four_punch_enabled)
          `)
          .eq("id", employeeId)
          .maybeSingle();
        empData = data;
      }

      const mainBranch = (empData as any)?.branches;
      const assignedSite = (empData as any)?.work_locations;
      const hasSpecificSite = Boolean(empData?.default_work_location_id && assignedSite);

      setDefaultWorkLocationId(hasSpecificSite ? empData.default_work_location_id : null);

      if (hasSpecificSite && assignedSite) {
        setBranch({
          name: `${assignedSite.name} (${mainBranch?.name || "Site"})`,
          latitude: assignedSite.latitude ?? mainBranch?.latitude ?? null,
          longitude: assignedSite.longitude ?? mainBranch?.longitude ?? null,
          geofence_radius_m: assignedSite.geofence_radius_m || 100,
          work_start_time: assignedSite.work_start_time || "07:30",
          work_end_time: assignedSite.work_end_time || "17:00",
          break_start_time: assignedSite.break_start_time || "11:30",
          break_end_time: assignedSite.break_end_time || "13:00",
          late_grace_minutes: assignedSite.late_grace_minutes ?? mainBranch?.late_grace_minutes ?? 15,
          early_leave_grace_minutes: assignedSite.early_leave_grace_minutes ?? mainBranch?.early_leave_grace_minutes ?? 15,
          is_four_punch_enabled: assignedSite.is_four_punch_enabled ?? false,
        });
      } else if (mainBranch) {
        setBranch({
          name: mainBranch.name || "Main Branch",
          latitude: mainBranch.latitude ?? null,
          longitude: mainBranch.longitude ?? null,
          geofence_radius_m: mainBranch.geofence_radius_m || 100,
          work_start_time: mainBranch.work_start_time || "08:00",
          work_end_time: mainBranch.work_end_time || "17:00",
          break_start_time: mainBranch.break_start_time || "12:00",
          break_end_time: mainBranch.break_end_time || "13:00",
          late_grace_minutes: mainBranch.late_grace_minutes ?? 15,
          early_leave_grace_minutes: mainBranch.early_leave_grace_minutes ?? 15,
          is_four_punch_enabled: mainBranch.is_four_punch_enabled ?? false,
        });
      } else {
        setBranch(null);
      }

      setBranchLoading(false);
    })();
  }, [employeeId]);

  return { branch, branchLoading, defaultWorkLocationId };
}
