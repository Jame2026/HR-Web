import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface DepartmentSettingItem {
  id: string;
  name: string;
  head_of_department_name?: string | null;
  head_of_department_id?: string | null;
}

export function useApproverContextData() {
  const [dbDepartments, setDbDepartments] = useState<DepartmentSettingItem[]>([]);
  const [configuredHrIds, setConfiguredHrIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("hrsystem_leave_hr_reviewer_ids");
      if (raw) return JSON.parse(raw);
      const single = localStorage.getItem("hrsystem_leave_hr_reviewer_id");
      return single ? [single] : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    supabase
      .from("departments")
      .select("id, name, head_of_department_name, head_of_department_id")
      .is("deleted_at", null)
      .then(({ data }) => {
        if (data && data.length > 0) setDbDepartments(data);
      });

    supabase
      .from("system_settings")
      .select("key, value")
      .in("key", ["leave_hr_reviewer_ids", "leave_hr_reviewer_id", "leave_hr_reviewer_names"])
      .then(({ data }) => {
        const idsRow = data?.find((r) => r.key === "leave_hr_reviewer_ids");
        const singleRow = data?.find((r) => r.key === "leave_hr_reviewer_id");
        let ids: string[] = [];
        if (idsRow?.value) {
          try {
            ids = JSON.parse(idsRow.value);
          } catch {
            ids = idsRow.value.split(",").map((s: string) => s.trim()).filter(Boolean);
          }
        } else if (singleRow?.value) {
          ids = [singleRow.value];
        }
        if (ids.length > 0) {
          setConfiguredHrIds(ids);
          localStorage.setItem("hrsystem_leave_hr_reviewer_ids", JSON.stringify(ids));
        }
      });

    const handleHrUpdate = () => {
      try {
        const raw = localStorage.getItem("hrsystem_leave_hr_reviewer_ids");
        if (raw) setConfiguredHrIds(JSON.parse(raw));
        else {
          const single = localStorage.getItem("hrsystem_leave_hr_reviewer_id");
          setConfiguredHrIds(single ? [single] : []);
        }
      } catch {
        setConfiguredHrIds([]);
      }
    };
    window.addEventListener("leave_hr_reviewer_updated", handleHrUpdate);
    return () => window.removeEventListener("leave_hr_reviewer_updated", handleHrUpdate);
  }, []);

  const [configuredHrEmployees, setConfiguredHrEmployees] = useState<any[]>([]);

  useEffect(() => {
    if (configuredHrIds.length === 0) {
      setConfiguredHrEmployees([]);
      return;
    }
    supabase
      .from("employees")
      .select("id, first_name, last_name, display_name, full_name, role, position, department, avatar_url, employee_code")
      .in("id", configuredHrIds)
      .is("deleted_at", null)
      .then(({ data }) => {
        if (data && data.length > 0) setConfiguredHrEmployees(data as any);
      });
  }, [configuredHrIds]);

  return {
    dbDepartments,
    configuredHrIds,
    configuredHrEmployees,
    configuredHrId: configuredHrIds[0] || "",
  };
}
