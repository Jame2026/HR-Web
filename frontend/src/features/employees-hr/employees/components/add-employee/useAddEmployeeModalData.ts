import { useState, useEffect, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import type { ModalManagerEmployee } from "./types";
import type { EmployeeFormState } from "../../types";
import { getBranchCode, deriveBuHandle, DEPARTMENTS } from "../../constants";

const asData = (path: string) => api.get<any[]>(path).then((data) => ({ data })).catch(() => ({ data: null as any[] | null }));

const REFERENCE_WAIT_MS = 10000;

const SEED_POSITIONS = [
  "ACM Grocery II",
  "ACM-SF & Butchery",
  "AP - Non Trade",
  "Account Payable Executive",
  "Account Payable Officer",
  "Account Payable Supervisor",
  "Account Receivable Executive",
  "Account Receivable Officer",
  "Accounting Assistant",
  "Accounting Intern",
  "Accounting Manager",
  "Accounting Supervisor",
  "Acting Assistant Store Manager",
  "Manager",
  "Supervisor",
  "Officer",
  "Staff",
  "Assistant",
  "Intern",
];

export interface UseAddEmployeeModalDataOptions {
  passedDepartments?: string[];
  passedDivisions?: string[];
  passedPositions?: string[];
}

export function useAddEmployeeModalData(
  isOpen: boolean,
  form: EmployeeFormState,
  options: UseAddEmployeeModalDataOptions = {}
) {
  const { passedDepartments, passedDivisions, passedPositions } = options;
  const [dbBranches, setDbBranches] = useState<Array<{ id: string; name: string; location: string | null }>>([]);
  const [dbWorkLocations, setDbWorkLocations] = useState<Array<{ id: string; name: string; description: string | null; branch_id: string | null }>>([]);
  const [dbEmployees, setDbEmployees] = useState<ModalManagerEmployee[]>([]);
  const [dbDivisions, setDbDivisions] = useState<Array<{ id: string; name: string; branch_id?: string | null; status?: string | null }>>([]);
  const [dbDepartments, setDbDepartments] = useState<Array<{ id: string; name: string; branch_id?: string | null; status?: string | null; head_of_department_id?: string | null; head_of_department_name?: string | null }>>([]);
  const [dbPositions, setDbPositions] = useState<Array<{ id: string; name: string; branch_id?: string | null; status?: string | null }>>([]);
  const [dbEmployeeTypes] = useState<Array<{ id: string; name: string; branch_id?: string | null }>>([]);
  const [dbEmployeeLevels, setDbEmployeeLevels] = useState<Array<{ id: string; name: string; branch_id?: string | null; status?: string | null }>>([]);
  const [dbContractTypes, setDbContractTypes] = useState<Array<{ id: string; name: string; term?: string; period_months?: number | null; branch_id?: string | null; status?: string | null }>>([]);
  const [scheduleTemplates, setScheduleTemplates] = useState<Array<{ id: string; title: string }>>([]);

  const [referenceReady, setReferenceReady] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const fallback = setTimeout(() => setReferenceReady(true), REFERENCE_WAIT_MS);

    Promise.all([
      asData("/reference/branches"),
      asData("/reference/work-locations"),
      // Basic directory fields only; the server hides personal data from callers without employee access.
      asData("/employees/directory"),
      api.get<{ assignmentRoles?: Record<string, { name: string; is_admin: boolean }> }>("/employees/directory-metadata")
        .then((meta) => ({ data: Object.entries(meta.assignmentRoles || {}).map(([email, role]) => ({ email, app_roles: role })) }))
        .catch(() => ({ data: [] as any[] })),
      asData("/reference/divisions"),
      asData("/reference/departments"),
      asData("/reference/positions"),
      asData("/reference/contract-types"),
      asData("/reference/employee-levels"),
      asData("/attendance/schedule-template-names"),
    ]).then(([bRes, wRes, eRes, uRes, divRes, dRes, pRes, cRes, lvlRes, scheduleRes]) => {
      if (bRes.data) setDbBranches(bRes.data);
      if (wRes.data) setDbWorkLocations((wRes.data as any[]).filter((w) => !w.status || w.status !== "disabled"));
      if (divRes.data) setDbDivisions(divRes.data.filter((d) => !d.status || d.status !== "disabled"));
      if (dRes.data) setDbDepartments(dRes.data.filter((d) => !d.status || d.status !== "disabled"));
      if (pRes.data) setDbPositions(pRes.data.filter((p) => !p.status || p.status !== "disabled"));
      if (cRes.data) setDbContractTypes(cRes.data.filter((c) => !c.status || c.status !== "disabled"));
      if (lvlRes?.data) setDbEmployeeLevels((lvlRes.data as any[]).filter((l) => !l.status || l.status !== "disabled"));
      if (scheduleRes?.data) setScheduleTemplates(scheduleRes.data.filter((s) => typeof s.id === "string" && typeof s.title === "string"));

      const rawEmployees = (eRes.data || []) as any[];
      const assignments = (uRes.data || []) as any[];

      const enriched: ModalManagerEmployee[] = rawEmployees.map((emp) => {
        const empEmail = emp.email?.toLowerCase().trim();
        const matchedAssignment = assignments.find((a) => a.email && a.email.toLowerCase().trim() === empEmail);
        const assignedRoleName = matchedAssignment?.app_roles?.name || null;
        const realRole = assignedRoleName || emp.position || emp.role || "Staff";
        const lowerRole = realRole.toLowerCase();
        const isManager = Boolean(matchedAssignment?.app_roles?.is_admin) || lowerRole.includes("manager") || lowerRole.includes("head") || lowerRole.includes("lead") || lowerRole.includes("director") || lowerRole.includes("supervisor");
        return { ...emp, realRole, isManager, isAdmin: Boolean(matchedAssignment?.app_roles?.is_admin) };
      });

      setDbEmployees(enriched);
    }).finally(() => {
      clearTimeout(fallback);
      setReferenceReady(true);
    });

    return () => clearTimeout(fallback);
  }, [isOpen]);

  const cleanBranches = useMemo(() => {
    return dbBranches.filter((b) => !b.name.toLowerCase().startsWith("site:") && !b.id.startsWith("site:") && !b.name.toLowerCase().includes("(site)"));
  }, [dbBranches]);

  const currentBranch = useMemo(() => {
    if (!form.branch_id && !form.bu_full_name && !form.code_bu) return null;
    return (
      cleanBranches.find((b) => b.id === form.branch_id) ||
      cleanBranches.find((b) => b.name.toLowerCase().trim() === (form.bu_full_name || "").toLowerCase().trim()) ||
      cleanBranches.find((b) => getBranchCode(b.name) === form.code_bu) ||
      null
    );
  }, [cleanBranches, form.branch_id, form.bu_full_name, form.code_bu]);

  const currentBranchName = currentBranch?.name || form.bu_full_name || cleanBranches[0]?.name || "";

  const workSites = useMemo(() => {
    const activeSites = dbWorkLocations.filter((w: any) => !w.status || w.status !== "disabled");
    if (!currentBranch) return activeSites;
    return [...activeSites].sort((a, b) => {
      const aMatch = a.branch_id === currentBranch.id ? -1 : 1;
      const bMatch = b.branch_id === currentBranch.id ? -1 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [dbWorkLocations, currentBranch]);

  const currentSiteSelectValue = useMemo(() => {
    if (!form.site && !form.default_work_location_id) return "";
    const matched = workSites.find(
      (w) => w.id === form.default_work_location_id || w.name.toLowerCase().trim() === (form.site || "").toLowerCase().trim()
    );
    return matched ? matched.id : "";
  }, [workSites, form.site, form.default_work_location_id]);

  const divisions = useMemo(() => {
    const list = dbDivisions.map((d) => d.name?.trim()).filter(Boolean);
    const merged = Array.from(new Set([...(passedDivisions || []), ...list]));
    return merged;
  }, [dbDivisions, passedDivisions]);

  const departments = useMemo(() => {
    const list = dbDepartments.map((d) => d.name?.trim()).filter(Boolean);
    const merged = Array.from(new Set([...(passedDepartments || []), ...list]));
    return merged.length > 0 ? merged : DEPARTMENTS;
  }, [dbDepartments, passedDepartments]);

  const positions = useMemo(() => {
    const list = dbPositions.map((p) => p.name?.trim()).filter(Boolean);
    const merged = Array.from(new Set([...(passedPositions || []), ...list]));
    return merged.length > 0 ? merged : SEED_POSITIONS;
  }, [dbPositions, passedPositions]);

  const employeeTypes = useMemo(() => {
    const list = dbEmployeeTypes.map((t) => t.name?.trim()).filter(Boolean);
    return list.length > 0 ? Array.from(new Set(list)) : ["Full-Time", "Part-Time", "Probationary", "Internship", "Casual"];
  }, [dbEmployeeTypes]);

  const employeeLevels = useMemo(() => {
    const list = dbEmployeeLevels.map((l) => l.name?.trim()).filter(Boolean);
    return list.length > 0
      ? Array.from(new Set(list))
      : [
          "Intern",
          "Junior",
          "Mid-level",
          "Senior",
          "Lead",
          "Supervisor",
          "Manager",
          "Director",
          "Executive",
        ];
  }, [dbEmployeeLevels]);

  const contractTypes = useMemo(() => {
    const list = dbContractTypes.map((c) => c.name?.trim()).filter(Boolean);
    return list.length > 0 ? Array.from(new Set(list)) : ["1-YEAR FDC", "2-YEAR FDC", "3-YEAR FDC", "PERMANENT (UDC)", "PROBATION", "Internship"];
  }, [dbContractTypes]);

  const buManagers = useMemo(() => {
    return dbEmployees;
  }, [dbEmployees]);

  return {
    referenceReady,
    cleanBranches,
    currentBranch,
    currentBranchName,
    workSites,
    currentSiteSelectValue,
    divisions,
    departments,
    positions,
    employeeTypes,
    employeeLevels,
    contractTypes,
    scheduleTemplates,
    rawContractTypes: dbContractTypes,
    buManagers,
    buCeos: buManagers,
    orgDepartments: dbDepartments,
    getBranchCode,
    deriveBuHandle,
  };
}
