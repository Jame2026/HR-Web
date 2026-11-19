import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { BranchOption } from "./types";
import { BU_DEFAULT_EMPLOYEE_LEVELS } from "@/features/employees-hr/employees/constants";
import {
  buildBuOptions,
  buildDivisionOptions,
  buildSiteOptions,
  buildDepartmentOptions,
  buildPositionOptions,
  buildEmployeeLevelOptions,
} from "./changeStatusOptionsUtils";

interface UseChangeStatusMasterDataParams {
  branches?: BranchOption[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employees?: any[];
  selectedEmployee?: any;
  bu?: string;
  site?: string;
  division?: string;
  department?: string;
  position?: string;
  employeeLevel?: string;
  isOpen?: boolean;
}

export function useChangeStatusMasterData({
  branches = [],
  divisions = [],
  departments = [],
  positions = [],
  employees = [],
  selectedEmployee,
  bu = "",
  site = "",
  division = "",
  department = "",
  position = "",
  employeeLevel = "",
  isOpen = true,
}: UseChangeStatusMasterDataParams) {
  const [buList, setBuList] = useState<BranchOption[]>(branches);
  const [dbDivisions, setDbDivisions] = useState<string[]>([]);
  const [dbDepartments, setDbDepartments] = useState<string[]>([]);
  const [dbPositions, setDbPositions] = useState<string[]>([]);
  const [dbEmployeeLevels, setDbEmployeeLevels] = useState<string[]>(BU_DEFAULT_EMPLOYEE_LEVELS);
  const [dbWorkLocations, setDbWorkLocations] = useState<Array<{ id: string; name: string; branch_id: string | null }>>([]);
  const [dbContractTypes, setDbContractTypes] = useState<Array<{ id?: string; name: string; branch_id?: string | null; status?: string | null; period_months?: number | null; term?: string | null }>>([]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    api.get<typeof dbContractTypes>("/reference/contract-types")
      .then((data) => { if (active) setDbContractTypes(data); })
      .catch(() => { if (active) setDbContractTypes([]); });
    return () => { active = false; };
  }, [isOpen]);

  const reloadBranches = useCallback(() => {
    api.get<BranchOption[]>("/reference/branches")
      .then((data) => { if (data.length > 0) setBuList(data); }).catch(() => {});
  }, []);

  const reloadDivisions = useCallback(() => {
    api.get<any[]>("/reference/divisions")
      .then((data) => {
        if (data && data.length > 0) {
          setDbDivisions(Array.from(new Set(
            data.filter((d: any) => !d.status || d.status !== "disabled").map((d: any) => d.name?.trim()).filter(Boolean)
          )));
        }
      }).catch(() => {});
  }, []);

  const reloadDepartments = useCallback(() => {
    api.get<any[]>("/reference/departments")
      .then((data) => {
        if (data && data.length > 0) {
          setDbDepartments(Array.from(new Set(
            data.filter((d: any) => !d.status || d.status !== "disabled").map((d: any) => d.name?.trim()).filter(Boolean)
          )));
        }
      }).catch(() => {});
  }, []);

  const reloadPositions = useCallback(() => {
    api.get<any[]>("/reference/positions")
      .then((data) => {
        if (data && data.length > 0) {
          setDbPositions(Array.from(new Set(
            data.filter((d: any) => !d.status || d.status !== "disabled").map((d: any) => d.name?.trim()).filter(Boolean)
          )));
        }
      }).catch(() => {});
  }, []);

  const reloadEmployeeLevels = useCallback(() => {
    void api.get<any[]>("/reference/employee-levels").then((data) => {
        if (data && data.length > 0) {
          const list = Array.from(new Set(
            data.filter((l: any) => !l.status || l.status.toLowerCase() !== "disabled").map((l: any) => l.name?.trim()).filter(Boolean)
          ));
          setDbEmployeeLevels(list.length > 0 ? list : BU_DEFAULT_EMPLOYEE_LEVELS);
        } else {
          setDbEmployeeLevels(BU_DEFAULT_EMPLOYEE_LEVELS);
        }
      })
      .catch(() => setDbEmployeeLevels(BU_DEFAULT_EMPLOYEE_LEVELS));
  }, []);

  const reloadWorkLocations = useCallback(() => {
    api.get<any[]>("/reference/work-locations")
      .then((data) => {
        if (data && data.length > 0) {
          setDbWorkLocations((data as any[]).filter((w) => !w.status || w.status !== "disabled").sort((a, b) => Number(Boolean(b.is_default)) - Number(Boolean(a.is_default)) || a.name.localeCompare(b.name)));
        }
      }).catch(() => {});
  }, []);

  useEffect(() => {
    if (isOpen && branches.length > 0) setBuList(branches);
  }, [isOpen, branches]);

  useEffect(() => {
    if (!isOpen) return;
    reloadBranches();
    reloadDivisions();
    reloadDepartments();
    reloadPositions();
    reloadEmployeeLevels();
    reloadWorkLocations();
  }, [isOpen, reloadBranches, reloadDivisions, reloadDepartments, reloadPositions, reloadEmployeeLevels, reloadWorkLocations]);

  const allBuOptions = useMemo(() => buildBuOptions(buList, employees), [buList, employees]);
  const allDivisionOptions = useMemo(() => buildDivisionOptions(divisions, dbDivisions, employees, selectedEmployee, division), [divisions, dbDivisions, employees, selectedEmployee, division]);
  const siteOptions = useMemo(() => buildSiteOptions(dbWorkLocations, buList, bu, site), [dbWorkLocations, bu, buList, site]);
  const allDepartmentOptions = useMemo(() => buildDepartmentOptions(departments, dbDepartments, employees, selectedEmployee, department), [departments, dbDepartments, employees, selectedEmployee, department]);
  const allPositionOptions = useMemo(() => buildPositionOptions(positions, dbPositions, employees, selectedEmployee, position), [positions, dbPositions, employees, selectedEmployee, position]);
  const allEmployeeLevelOptions = useMemo(() => buildEmployeeLevelOptions(dbEmployeeLevels, employees, employeeLevel), [dbEmployeeLevels, employees, employeeLevel]);
  const contractTypes = useMemo(() => {
    const branchId = allBuOptions.find((branch) => branch.name === bu || branch.id === bu)?.id;
    return Array.from(new Set(dbContractTypes
      .filter((type) => type.status?.toLowerCase() !== "disabled" && (!type.branch_id || !branchId || type.branch_id === branchId))
      .map((type) => type.name?.trim()).filter(Boolean)));
  }, [dbContractTypes, allBuOptions, bu]);

  return {
    buList,
    dbWorkLocations,
    contractTypes,
    rawContractTypes: dbContractTypes,
    allBuOptions,
    allDivisionOptions,
    siteOptions,
    allDepartmentOptions,
    allPositionOptions,
    allEmployeeLevelOptions,
    reloadBranches,
    reloadDivisions,
    reloadDepartments,
    reloadPositions,
    reloadEmployeeLevels,
    reloadWorkLocations,
  };
}
