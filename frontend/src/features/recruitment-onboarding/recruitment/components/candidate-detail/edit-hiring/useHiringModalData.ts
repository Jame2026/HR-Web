import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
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

    api.get<{ branches: BranchRecord[]; workLocations: WorkLocationRecord[]; employees: any[]; assignments: any[] }>("/recruitment/hiring-modal-data")
      .then(({ branches, workLocations, employees, assignments }) => {
        setDbBranches(branches || []);
        setDbWorkLocations(workLocations || []);
        setDbEmployees(enrichModalEmployees(employees || [], assignments || []));
      })
      .catch((error) => console.error("Failed to load hiring modal data:", error));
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
