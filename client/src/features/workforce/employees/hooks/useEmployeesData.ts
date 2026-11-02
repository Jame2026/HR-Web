import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { phoneToSyntheticEmail, isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { compareBiometricIds } from "@/lib/biometricUtils";
import type { Employee, Branch, AppRole, AccountStatus, BiometricDeviceRef } from "../types";

interface UseEmployeesDataProps {
  isPartnerBranchBlocked: boolean;
  targetBranch: string | null;
  selectedSiteId: string | null;
  workSites: { id: string; name: string; branch_id: string; is_default?: boolean }[];
}

export function useEmployeesData({
  isPartnerBranchBlocked,
  workSites: initialWorkSites = [],
}: UseEmployeesDataProps) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [workSites, setWorkSites] = useState<{ id: string; name: string; branch_id: string; is_default?: boolean }[]>(initialWorkSites);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [contractTypes, setContractTypes] = useState<string[]>([]);
  const [jobStatuses, setJobStatuses] = useState<string[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [employeeTypes, setEmployeeTypes] = useState<string[]>(["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"]);
  const [employeeLevels, setEmployeeLevels] = useState<string[]>(["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"]);
  const [managerEmails, setManagerEmails] = useState<Set<string>>(new Set());
  const [accountStatus, setAccountStatus] = useState<Record<string, AccountStatus>>({});
  const [biometricDevices, setBiometricDevices] = useState<BiometricDeviceRef[]>([]);
  const [loading, setLoading] = useState(true);

  const loadEmployees = useCallback(() => {
    if (isPartnerBranchBlocked) {
      setEmployees([]); setLoading(false);
      return;
    }

    // Administration needs to show both active and soft-deleted employees.
    // Other API consumers keep the default active-only directory response.
    api.get<any[]>("/employees/directory?includeDeleted=true")
      .then((data) => {
        setLoading(false);
        const formatted = (data || []).map((x: any) => ({
          ...x,
          branches: Array.isArray(x.branches) ? x.branches[0] : x.branches || null,
          work_locations: Array.isArray(x.work_locations) ? x.work_locations[0] : x.work_locations || null,
        })) as Employee[];

        formatted.sort((a, b) => {
          const idComp = compareBiometricIds(a.biometric_user_id, b.biometric_user_id);
          if (idComp !== 0) return idComp;
          return `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
        });

        setEmployees(formatted);
      })
      .catch(() => { setLoading(false); toast("Error", "Failed to load employee directory", "error"); });
  }, [isPartnerBranchBlocked]);

  useEffect(() => {
    loadEmployees();
    if (isPartnerBranchBlocked) {
      setBranches([]);
      return;
    }

    api.get<Branch[]>("/reference/branches").then(setBranches).catch(() => setBranches([]));
    // Work sites come from the branch scope via props (useEmployees).

    const loadRealTable = async (tbl: string, setter: (vals: string[]) => void, fallback: string[] = []) => {
      try {
        const endpoint = `/reference/${tbl.replaceAll("_", "-")}`;
        const data = await api.get<any[]>(endpoint);
        if (data) {
          const vals = Array.from(new Set(data.map((d: any) => d.name).filter(Boolean)));
          setter(vals.length > 0 ? vals : fallback);
        } else if (fallback.length > 0) {
          setter(fallback);
        }
      } catch {
        if (fallback.length > 0) setter(fallback);
      }
    };

    loadRealTable("departments", setDepartments);
    loadRealTable("divisions", setDivisions);
    loadRealTable("positions", setPositions);
    setEmployeeTypes(["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"]);
    loadRealTable("employee_levels", setEmployeeLevels, ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"]);
    loadRealTable("contract_types", setContractTypes);
    loadRealTable("job_statuses", setJobStatuses);

    api.get<any>("/employees/directory-metadata").then((metadata) => {
      setRoles(metadata.roles || []);
      setManagerEmails(new Set(metadata.managerEmails || []));
    }).catch(() => { setRoles([]); setManagerEmails(new Set()); });

    api.get<BiometricDeviceRef[]>("/reference/biometric-devices")
      .then(setBiometricDevices).catch(() => setBiometricDevices([]));
  }, [loadEmployees, isPartnerBranchBlocked]);

  useEffect(() => {
    const identifiers = employees
      .flatMap((e) => [e.email?.trim().toLowerCase(), e.phone ? phoneToSyntheticEmail(e.phone) : null])
      .filter(Boolean) as string[];

    if (identifiers.length === 0) {
      setAccountStatus({});
      return;
    }
    api.get<any>(`/employees/directory-metadata?emails=${encodeURIComponent(identifiers.join(","))}`).then((metadata) => {
      const statusMap: Record<string, AccountStatus> = { ...(metadata.accountStatus || {}) };
      Object.entries(statusMap).forEach(([key, value]) => {
        if (isPhoneSyntheticEmail(key)) statusMap[syntheticEmailToPhone(key)] = value as AccountStatus;
      });
      setAccountStatus(statusMap);
    }).catch(() => setAccountStatus({}));
  }, [employees]);

  return {
    employees, setEmployees, branches, workSites, departments, divisions, positions,
    employeeTypes, employeeLevels, roles, contractTypes, jobStatuses,
    managerEmails, accountStatus, biometricDevices, loading, loadEmployees,
  };
}
