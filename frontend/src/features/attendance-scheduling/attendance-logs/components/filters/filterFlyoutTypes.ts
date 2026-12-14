import type { WorkLocation } from "../../types";

export interface FilterOptionItem {
  id: string;
  label: string;
  fullLabel?: string;
  isSubItem?: boolean;
}

export interface FilterFlyoutMenuProps {
  buttonLabel?: string;
  buttonClassName?: string;
  align?: "start" | "end";
  onApplyFilters?: (filters: { branch: string; workLocation: string; division: string; department: string; role: string; employmentType: string; employeeLevel: string }) => void;
  filterBranch?: string;
  setFilterBranch?: (branch: string) => void;
  filterWorkLocation?: string;
  setFilterWorkLocation?: (locId: string) => void;
  filterDivision?: string;
  setFilterDivision?: (division: string) => void;
  filterDepartment?: string;
  setFilterDepartment?: (dept: string) => void;
  filterRole?: string;
  setFilterRole?: (role: string) => void;
  filterEmploymentType?: string;
  setFilterEmploymentType?: (type: string) => void;
  filterEmployeeLevel?: string;
  setFilterEmployeeLevel?: (level: string) => void;
  branches?: { id: string; name: string }[];
  workLocations?: WorkLocation[];
  divisions?: string[];
  depts?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
  onOpenChange?: (isOpen: boolean) => void;
}

export type ActiveCategory = "bu" | "site" | "division" | "department" | "position" | "employee_type" | "employee_level";
