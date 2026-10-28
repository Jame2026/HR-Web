import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { BranchOption } from "./types";
import { BU_DEFAULT_EMPLOYEE_LEVELS } from "@/features/workforce/employees/constants";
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

  const reloadBranches = useCallback(() => {
    supabase.from("branches").select("id, name").is("deleted_at", null).order("name")
      .then(({ data }) => { if (data && data.length > 0) setBuList(data as BranchOption[]); });
  }, []);

  const reloadDivisions = useCallback(() => {
    supabase.from("divisions").select("name, status").is("deleted_at", null).order("name")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setDbDivisions(Array.from(new Set(
            data.filter((d: any) => !d.status || d.status !== "disabled").map((d: any) => d.name?.trim()).filter(Boolean)
          )));
        }
      });
  }, []);

  const reloadDepartments = useCallback(() => {
    supabase.from("departments").select("name, status").is("deleted_at", null).order("name")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setDbDepartments(Array.from(new Set(
            data.filter((d: any) => !d.status || d.status !== "disabled").map((d: any) => d.name?.trim()).filter(Boolean)
          )));
        }
      });
  }, []);

  const reloadPositions = useCallback(() => {
    supabase.from("positions").select("name, status").is("deleted_at", null).order("name")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setDbPositions(Array.from(new Set(
            data.filter((d: any) => !d.status || d.status !== "disabled").map((d: any) => d.name?.trim()).filter(Boolean)
          )));
        }
      });
  }, []);

  const reloadEmployeeLevels = useCallback(() => {
    void Promise.resolve(
      supabase.from("employee_levels").select("name, status, sort_order").is("deleted_at", null)
        .order("sort_order", { ascending: true }).order("name")
    ).then(({ data, error }) => {
        if (!error && data && data.length > 0) {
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
    supabase.from("work_locations").select("id, name, description, branch_id, status, is_default").is("deleted_at", null)
      .order("is_default", { ascending: false }).order("name")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setDbWorkLocations((data as any[]).filter((w) => !w.status || w.status !== "disabled"));
        }
      });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (branches && branches.length > 0) setBuList(branches);
    reloadBranches();
    reloadDivisions();
    reloadDepartments();
    reloadPositions();
    reloadEmployeeLevels();
    reloadWorkLocations();
  }, [isOpen, branches, reloadBranches, reloadDivisions, reloadDepartments, reloadPositions, reloadEmployeeLevels, reloadWorkLocations]);

  const allBuOptions = useMemo(() => buildBuOptions(buList, employees), [buList, employees]);
  const allDivisionOptions = useMemo(() => buildDivisionOptions(divisions, dbDivisions, employees, selectedEmployee, division), [divisions, dbDivisions, employees, selectedEmployee, division]);
  const siteOptions = useMemo(() => buildSiteOptions(dbWorkLocations, buList, bu, site), [dbWorkLocations, bu, buList, site]);
  const allDepartmentOptions = useMemo(() => buildDepartmentOptions(departments, dbDepartments, employees, selectedEmployee, department), [departments, dbDepartments, employees, selectedEmployee, department]);
  const allPositionOptions = useMemo(() => buildPositionOptions(positions, dbPositions, employees, selectedEmployee, position), [positions, dbPositions, employees, selectedEmployee, position]);
  const allEmployeeLevelOptions = useMemo(() => buildEmployeeLevelOptions(dbEmployeeLevels, employees, employeeLevel), [dbEmployeeLevels, employees, employeeLevel]);

  return {
    buList,
    dbWorkLocations,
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
