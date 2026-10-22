import { memo, useState, useEffect, useMemo, useCallback } from "react";
import type { EmployeeFormState } from "../../../types";
import type { ModalManagerEmployee } from "../types";
import { OrgLocationFields } from "./OrgLocationFields";
import { OrgCompensationFields } from "./OrgCompensationFields";
import { SearchableSelect } from "@/components/SearchableSelect";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { formatKhmerFullName } from "../../../nameUtils";
import { supabase } from "@/lib/supabase";

export interface OrgJoiningDepartmentItem {
  id: string;
  name: string;
  branch_id?: string | null;
  status?: string | null;
  head_of_department_id?: string | null;
  head_of_department_name?: string | null;
}

interface OrgJoiningInfoSectionProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
  cleanBranches?: Array<{ id: string; name: string; location?: string | null }>;
  currentBranch?: { id: string; name: string; location?: string | null } | null;
  currentBranchName?: string;
  workSites: Array<{ id: string; name: string; description: string | null; branch_id: string | null }>;
  onSelectBranch?: (branchId: string) => void;
  onSelectSite: (siteIdOrVal: string) => void;
  buManagers?: ModalManagerEmployee[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
  orgDepartments?: OrgJoiningDepartmentItem[];
}

export const OrgJoiningInfoSection = memo(function OrgJoiningInfoSection({
  form,
  onChange,
  cleanBranches = [],
  currentBranchName,
  workSites,
  onSelectBranch,
  onSelectSite,
  buManagers = [],
  divisions = [],
  departments = [],
  positions = [],
  employeeTypes = [],
  employeeLevels = [
    "Intern",
    "Junior",
    "Mid-level",
    "Senior",
    "Lead",
    "Supervisor",
    "Manager",
    "Director",
    "Executive",
  ],
  orgDepartments = [],
}: OrgJoiningInfoSectionProps) {
  const [fetchedDepts, setFetchedDepts] = useState<OrgJoiningDepartmentItem[]>([]);

  useEffect(() => {
    if (orgDepartments && orgDepartments.length > 0) return;
    supabase
      .from("departments")
      .select("id, name, branch_id, status, head_of_department_id, head_of_department_name")
      .is("deleted_at", null)
      .order("name")
      .then(({ data }) => {
        if (data) setFetchedDepts(data);
      });
  }, [orgDepartments]);

  const activeOrgDepts = orgDepartments && orgDepartments.length > 0 ? orgDepartments : fetchedDepts;

  const currentPos = form.position || form.role || "";
  const allPositions = currentPos && !positions.includes(currentPos) ? [currentPos, ...positions] : positions;
  const currentDiv = form.division || "";
  const allDivisions = Array.from(new Set([
    ...(currentDiv ? [currentDiv] : []),
    ...divisions,
  ]));
  const currentDept = form.department || "";
  const allDepartments = Array.from(new Set([
    ...(currentDept ? [currentDept] : []),
    ...departments,
  ]));
  const currentLvl = form.employee_level || "";
  const allEmployeeLevels = Array.from(new Set([
    ...(currentLvl ? [currentLvl] : []),
    ...employeeLevels,
  ]));

  // Helper to find department from Org page (master data does not belong to any specific BU)
  const findOrgDepartment = useCallback((deptName?: string | null) => {
    if (!deptName) return null;
    const trimmed = deptName.toLowerCase().trim();
    return (
      activeOrgDepts.find(
        (d) => d.name?.toLowerCase().trim() === trimmed && d.head_of_department_name
      ) ||
      activeOrgDepts.find((d) => d.name?.toLowerCase().trim() === trimmed) ||
      null
    );
  }, [activeOrgDepts]);

  // Auto-fill Head of Department when form.department is present and head_of_department is not set
  useEffect(() => {
    if (!form.department || form.head_of_department) return;
    const matchedDept = findOrgDepartment(form.department);

    if (matchedDept?.head_of_department_name) {
      const hodName = matchedDept.head_of_department_name.trim();
      onChange("head_of_department", hodName);
      let hodId = matchedDept.head_of_department_id;
      if (!hodId && buManagers.length > 0) {
        const empMatch = buManagers.find((m) => {
          const mName = formatKhmerFullName(m).toLowerCase().trim();
          const hName = hodName.toLowerCase();
          return mName === hName || mName.includes(hName) || hName.includes(mName);
        });
        if (empMatch) hodId = empMatch.id;
      }
      onChange("head_of_department_id", hodId || "");
    }
  }, [form.department, form.head_of_department, activeOrgDepts, buManagers, onChange, findOrgDepartment]);

  // Options for Head of Department: derived strictly from the Departments page at Org
  const hodOptions = useMemo(() => {
    const list: Array<{ value: string; label: string; sublabel: string; id?: string }> = [];
    const seenNames = new Set<string>();

    // 1. Only department heads configured on the Org page
    activeOrgDepts.forEach((dept) => {
      const hodName = dept.head_of_department_name?.trim();
      if (hodName && !seenNames.has(hodName.toLowerCase())) {
        seenNames.add(hodName.toLowerCase());
        const empMatch = buManagers.find((m) => {
          const mName = formatKhmerFullName(m).toLowerCase().trim();
          const hName = hodName.toLowerCase();
          return mName === hName || mName.includes(hName) || hName.includes(mName);
        });
        list.push({
          value: hodName,
          label: hodName,
          sublabel: `Head of ${dept.name}`,
          id: dept.head_of_department_id || empMatch?.id || "",
        });
      }
    });

    // 2. Preserve existing head_of_department if editing an employee with an existing value
    if (form.head_of_department && !seenNames.has(form.head_of_department.toLowerCase())) {
      list.push({
        value: form.head_of_department,
        label: form.head_of_department,
        sublabel: "Head of Department",
        id: form.head_of_department_id || "",
      });
    }

    list.sort((a, b) => a.label.localeCompare(b.label));
    return list;
  }, [activeOrgDepts, buManagers, form.head_of_department, form.head_of_department_id]);

  const selectedHodValue = useMemo(() => {
    if (form.head_of_department) {
      const found = hodOptions.find(
        (opt) => opt.value.toLowerCase() === form.head_of_department.toLowerCase()
      );
      if (found) return found.value;
      return form.head_of_department;
    }
    if (form.head_of_department_id) {
      const found = hodOptions.find((opt) => opt.id === form.head_of_department_id);
      if (found) return found.value;
    }
    return "";
  }, [form.head_of_department, form.head_of_department_id, hodOptions]);

  return (
    <div className="space-y-4">
      <h3 className="text-xs font-bold text-[#253C7D] uppercase tracking-wider">Joining Info</h3>
      <div className="space-y-3 max-w-xl">
        {/* 1. Joining Date */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">
            Joining Date <span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <DatePickerDMY
              required
              value={form.join_date || form.start_date || ""}
              onChange={(val) => {
                onChange("join_date", val);
                onChange("start_date", val);
              }}
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-[#253C7D] focus:ring-1 focus:ring-[#253C7D]"
            />
          </div>
        </div>

        {/* 2. Division */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">
            Division
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allDivisions}
              value={form.division || ""}
              onChange={(val) => onChange("division", val)}
              placeholder="Select Division"
              searchPlaceholder="Search division..."
              showClear
            />
          </div>
        </div>

        {/* 3. Department */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">
            Department
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allDepartments}
              value={form.department || ""}
              onChange={(val) => {
                onChange("department", val);
                if (val) {
                  const matchedDept = findOrgDepartment(val);
                  if (matchedDept?.head_of_department_name) {
                    const hodName = matchedDept.head_of_department_name.trim();
                    onChange("head_of_department", hodName);
                    let hodId = matchedDept.head_of_department_id;
                    if (!hodId && buManagers.length > 0) {
                      const empMatch = buManagers.find((m) => {
                        const mName = formatKhmerFullName(m).toLowerCase().trim();
                        const hName = hodName.toLowerCase();
                        return mName === hName || mName.includes(hName) || hName.includes(mName);
                      });
                      if (empMatch) hodId = empMatch.id;
                    }
                    onChange("head_of_department_id", hodId || "");
                  }
                }
              }}
              placeholder="Select Department"
              searchPlaceholder="Search department..."
              showClear
            />
          </div>
        </div>

        {/* 4 & 5. BU & Site */}
        <OrgLocationFields
          form={form}
          cleanBranches={cleanBranches}
          currentBranchName={currentBranchName}
          workSites={workSites}
          onSelectBranch={onSelectBranch}
          onSelectSite={onSelectSite}
        />

        {/* 6. Position */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">
            Position <span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allPositions}
              value={currentPos}
              onChange={(val) => {
                onChange("position", val);
                onChange("role", val);
              }}
              placeholder="Select Position"
              searchPlaceholder="Search position..."
              required
              showClear
            />
          </div>
        </div>

        {/* 7. Employee Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">
            Employee Type <span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={employeeTypes}
              value={form.employment_type || "Full-Time"}
              onChange={(val) => onChange("employment_type", val)}
              placeholder="Select Employee Type"
              searchPlaceholder="Search employee type..."
              required
            />
          </div>
        </div>

        {/* 8. Employee Level */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">
            Employee Level
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allEmployeeLevels}
              value={form.employee_level || ""}
              onChange={(val) => onChange("employee_level", val)}
              placeholder="Select Employee Level"
              searchPlaceholder="Search employee level..."
              showClear
            />
          </div>
        </div>

        {/* 9. Supervisor Name */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">Supervisor Name</label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={buManagers.map((m) => ({
                value: m.id,
                label: formatKhmerFullName(m),
                sublabel: m.realRole || m.role || m.position || m.department || "Staff",
              }))}
              value={form.reports_to || form.line_manager || ""}
              onChange={(val) => {
                const matched = buManagers.find((m) => m.id === val || formatKhmerFullName(m) === val);
                onChange("reports_to", matched?.id || val || "");
                onChange("line_manager", matched ? formatKhmerFullName(matched) : val || "");
              }}
              placeholder="Search / Select Supervisor (Line Manager)..."
              searchPlaceholder="Type name or role to search..."
              showClear
            />
          </div>
        </div>

        {/* 10. Head of Department */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">Head of Department</label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={hodOptions}
              value={selectedHodValue}
              onChange={(val) => {
                const matched = hodOptions.find(
                  (opt) => opt.value.toLowerCase() === (val || "").toLowerCase()
                );
                onChange("head_of_department", matched ? matched.label : val || "");
                onChange("head_of_department_id", matched?.id || "");
              }}
              placeholder="Search / Select Head of Department..."
              searchPlaceholder="Type name or department to search..."
              showClear
            />
          </div>
        </div>

        {/* 11. Compensation */}
        <OrgCompensationFields form={form} onChange={onChange} />
      </div>
    </div>
  );
});
