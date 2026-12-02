import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeFormState } from "../../../types";
import type { ModalManagerEmployee } from "../types";
import { OrgLocationFields } from "./OrgLocationFields";
import { OrgCompensationFields } from "./OrgCompensationFields";
import { OrgLeadershipFields } from "./OrgLeadershipFields";
import { SearchableSelect } from "@/components/SearchableSelect";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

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
  scheduleTemplates?: Array<{ id: string; title: string }>;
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
  scheduleTemplates = [],
}: OrgJoiningInfoSectionProps) {
  const $ui = useAppUiText();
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
  // Stored types are written as "FULL-TIME"/"Full Time" while the option list may use
  // another spelling; match loosely so the saved value still displays when editing.
  const typeKey = (value: string) => value.toLowerCase().replace(/[^a-z]/g, "");
  const currentType = form.employment_type || "";
  const matchedType = employeeTypes.find((type) => typeKey(type) === typeKey(currentType));
  const allEmployeeTypes = matchedType
    ? employeeTypes
    : currentType
      ? [currentType, ...employeeTypes]
      : employeeTypes;

  return (
    <div className="space-y-4">
      <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("Joining Info")}</h3>
      <div className="space-y-3 max-w-xl">
        {/* 1. Joining Date */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Joining Date")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <DatePickerDMY
              required
              value={form.join_date || form.start_date || ""}
              onChange={(val) => {
                onChange("join_date", val);
                onChange("start_date", val);
                if (form.register_nssf || form.nssf_info?.register_nssf) {
                  onChange("nssf_info", { ...form.nssf_info, joining_date: val });
                }
              }}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* 2. Division */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Division")}</label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allDivisions}
              value={form.division || ""}
              onChange={(val) => onChange("division", val)}
              placeholder={$ui("Select Division")}
              searchPlaceholder="Search division..."
              showClear
            />
          </div>
        </div>

        {/* 3. Department */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Department")}</label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allDepartments}
              value={form.department || ""}
              onChange={(val) => onChange("department", val)}
              placeholder={$ui("Select Department")}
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
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Position")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allPositions}
              value={currentPos}
              onChange={(val) => {
                onChange("position", val);
                onChange("role", val);
              }}
              placeholder={$ui("Select Position")}
              searchPlaceholder="Search position..."
              required
              showClear
            />
          </div>
        </div>

        {/* 7. Employee Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Employee Type")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allEmployeeTypes}
              value={matchedType || currentType}
              onChange={(val) => onChange("employment_type", val)}
              placeholder={$ui("Select Employee Type")}
              searchPlaceholder="Search employee type..."
              required
            />
          </div>
        </div>

        {/* 8. Employee Level */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Employee Level")}</label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={allEmployeeLevels}
              value={form.employee_level || ""}
              onChange={(val) => onChange("employee_level", val)}
              placeholder={$ui("Select Employee Level")}
              searchPlaceholder="Search employee level..."
              showClear
            />
          </div>
        </div>

        {/* 9 & 10. Supervisor & Head of Div. / Depart. */}
        <OrgLeadershipFields
          form={form}
          onChange={onChange}
          buManagers={buManagers}
          orgDepartments={orgDepartments}
          scheduleTemplates={scheduleTemplates}
        />

        {/* 11. Compensation */}
        <OrgCompensationFields form={form} onChange={onChange} />
      </div>
    </div>
  );
});
