import { useMemo } from "react";
import type { TimeRequest, WorkLocation } from "../../types";
import type { TimeRequestStatus } from "./timeRequestFilters";

interface TimeRequestFilterOptionSources {
  branches?: { id: string; name: string }[];
  workLocations?: WorkLocation[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
}

/**
 * Build distinct filter choices from reference data and loaded requests.
 */
export function useTimeRequestFilterOptions(
  requests: TimeRequest[],
  sources: TimeRequestFilterOptionSources,
) {
  const { branches, workLocations, divisions, departments, positions, employeeTypes, employeeLevels } = sources;

  /**
   * Merge branch references and request relations, deduplicating by ID.
   */
  const branchesList = useMemo(() => {
    const map = new Map<string, string>();
    if (branches && branches.length > 0) {
      branches.forEach((branch) => map.set(branch.id, branch.name));
    }
    requests.forEach((request) => {
      if (request.branches?.id && request.branches?.name) map.set(request.branches.id, request.branches.name);
      if (request.employees?.branches?.id && request.employees?.branches?.name) {
        map.set(request.employees.branches.id, request.employees.branches.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [branches, requests]);

  /**
   * Merge reference and request locations, deduplicating by ID.
   */
  const workLocationsList = useMemo(() => {
    const map = new Map<string, WorkLocation>();
    if (workLocations && workLocations.length > 0) {
      workLocations.forEach((location) => map.set(location.id, location));
    }
    requests.forEach((request) => {
      if (request.work_locations?.id && request.work_locations?.name) {
        map.set(request.work_locations.id, {
          id: request.work_locations.id,
          name: request.work_locations.name,
          branch_id: request.branch_id || "",
          is_default: false,
        });
      }
    });
    return Array.from(map.values());
  }, [workLocations, requests]);

  /**
   * Collect nonempty divisions from references and request employees.
   */
  const divisionsList = useMemo(() => {
    const values = new Set<string>(divisions || []);
    requests.forEach((request) => {
      if (request.employees?.division) values.add(request.employees.division.trim());
    });
    return Array.from(values).filter(Boolean);
  }, [divisions, requests]);

  /**
   * Collect nonempty departments from references and request employees.
   */
  const departmentsList = useMemo(() => {
    const values = new Set<string>(departments || []);
    requests.forEach((request) => {
      if (request.employees?.department) values.add(request.employees.department.trim());
    });
    return Array.from(values).filter(Boolean);
  }, [departments, requests]);

  /**
   * Collect distinct positions from references and employee roles/positions.
   */
  const positionsList = useMemo(() => {
    const values = new Set<string>(positions || []);
    requests.forEach((request) => {
      const position = request.employees?.role || request.employees?.position;
      if (position) values.add(position.trim());
    });
    return Array.from(values).filter(Boolean);
  }, [positions, requests]);

  /**
   * Collect distinct employee types from references and employment/contract types.
   */
  const employeeTypesList = useMemo(() => {
    const values = new Set<string>(employeeTypes || []);
    requests.forEach((request) => {
      const type = request.employees?.employment_type || request.employees?.contract_type;
      if (type) values.add(type.trim());
    });
    return Array.from(values).filter(Boolean);
  }, [employeeTypes, requests]);

  /**
   * Offer standard statuses, adding Voided and Cancelled only when present in the data.
   */
  const statusOptions = useMemo(() => {
    const options: { value: TimeRequestStatus; label: string }[] = [
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "record", label: "Recorded" },
      { value: "rejected", label: "Rejected" },
    ];
    if (requests.some((request) => request.status === "voided")) {
      options.push({ value: "voided", label: "Voided" });
    }
    if (requests.some((request) => request.status === "cancelled")) {
      options.push({ value: "cancelled", label: "Cancelled" });
    }
    return options;
  }, [requests]);

  return {
    branches: branchesList,
    workLocations: workLocationsList,
    divisions: divisionsList,
    departments: departmentsList,
    positions: positionsList,
    employeeTypes: employeeTypesList,
    employeeLevels: employeeLevels || [],
    statusOptions,
  };
}
