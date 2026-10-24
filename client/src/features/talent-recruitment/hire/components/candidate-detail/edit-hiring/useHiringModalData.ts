import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { ModalManagerEmployee, EditHiringFormData } from "./types";
import {
  type BranchRecord,
  type WorkLocationRecord,
  getBranchCode,
  filterCleanBranches,
  isEmployeeInCurrentBu,
  filterBuManagers,
  filterBuCeos,
  enrichModalEmployees,
  normalizeText,
} from "./hiringModalDataHelper";

export function useHiringModalData(isOpen: boolean, formData: EditHiringFormData) {
  const [dbBranches, setDbBranches] = useState<BranchRecord[]>([]);
  const [dbWorkLocations, setDbWorkLocations] = useState<WorkLocationRecord[]>([]);
  const [dbEmployees, setDbEmployees] = useState<ModalManagerEmployee[]>([]);

  useEffect(() => {
    if (!isOpen) return;

    Promise.all([
      supabase.from("branches").select("id, name, location").is("deleted_at", null).order("name"),
      supabase.from("work_locations").select("id, name, description, branch_id").is("deleted_at", null).order("name"),
      supabase.from("employees").select("id, first_name, last_name, email, phone, department, role, position, branch_id, bu_full_name, code_bu").is("deleted_at", null).order("first_name"),
      supabase.from("user_role_assignments").select("id, user_id, email, display_name, role_id, deleted_at, app_roles(id, name, is_admin, branch_id)").is("deleted_at", null),
    ]).then(([bRes, wRes, eRes, uRes]) => {
      if (bRes.data) setDbBranches(bRes.data);
      if (wRes.data) setDbWorkLocations(wRes.data);

      const rawEmployees = eRes.data || [];
      const assignments = (uRes.data || []) as any[];
      setDbEmployees(enrichModalEmployees(rawEmployees, assignments));
    });
  }, [isOpen]);

  const cleanBranches = useMemo(() => filterCleanBranches(dbBranches), [dbBranches]);

  const currentBranch = useMemo(() => {
    if (!formData.bu_full_name && !formData.code_bu) return null;
    return (
      cleanBranches.find(
        (b) =>
          (formData.bu_full_name &&
            b.name.toLowerCase() === formData.bu_full_name.trim().toLowerCase()) ||
          (formData.code_bu &&
            getBranchCode(b.name).toUpperCase() === formData.code_bu.trim().toUpperCase())
      ) || null
    );
  }, [cleanBranches, formData.bu_full_name, formData.code_bu]);

  const currentBranchName = currentBranch?.name || formData.bu_full_name || "Main Branch";

  const workSites = useMemo(() => {
    if (!currentBranch) return [];
    return dbWorkLocations.filter((wl) => wl.branch_id === currentBranch.id);
  }, [currentBranch, dbWorkLocations]);

  const matchedSubSite = useMemo(() => {
    if (!formData.site || workSites.length === 0) return null;
    return (
      workSites.find(
        (s) =>
          s.id === formData.site ||
          s.name.toLowerCase() === formData.site.trim().toLowerCase() ||
          formData.site.toLowerCase().includes(s.name.trim().toLowerCase())
      ) || null
    );
  }, [formData.site, workSites]);

  const currentSiteSelectValue = matchedSubSite ? matchedSubSite.id : "";

  const isCurrentBuEmp = useCallback(
    (emp: ModalManagerEmployee) =>
      isEmployeeInCurrentBu(emp, formData.bu_full_name, formData.code_bu, dbBranches),
    [formData.bu_full_name, formData.code_bu, dbBranches]
  );

  const buEmployees = useMemo(() => {
    const list = dbEmployees.filter(isCurrentBuEmp);
    const seen = new Set<string>();
    return list.filter((e) => {
      const key = `${normalizeText(e.first_name)}_${normalizeText(e.last_name)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [dbEmployees, isCurrentBuEmp]);

  const buManagers = useMemo(() => filterBuManagers(buEmployees), [buEmployees]);
  const buCeos = useMemo(() => filterBuCeos(buEmployees, buManagers), [buEmployees, buManagers]);

  return {
    dbBranches,
    dbWorkLocations,
    cleanBranches,
    currentBranch,
    currentBranchName,
    workSites,
    currentSiteSelectValue,
    getBranchCode,
    buManagers,
    buCeos,
  };
}
