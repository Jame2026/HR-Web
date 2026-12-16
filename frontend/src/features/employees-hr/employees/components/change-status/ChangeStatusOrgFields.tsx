import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { EMPLOYEE_TYPES, type ChangeStatusOrgFieldsProps } from "./types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { BU_DEFAULT_EMPLOYEE_LEVELS } from "../../constants";
import { FieldRow } from "./FieldRow";
import { useActiveChangeStatusTypeNames } from "@/features/employees-hr/status-changes/settings/useChangeStatusTypes";

const employmentTypeKey = (value: string) => value.trim().toLowerCase().replace(/[^a-z]/g, "");

export const ChangeStatusOrgFields: React.FC<ChangeStatusOrgFieldsProps> = ({
  statusType, setStatusType, effectiveDate, setEffectiveDate,
  bu = "", setBu, site, setSite, division = "", setDivision,
  department, setDepartment, position, setPosition,
  designation, setDesignation, employeeType, setEmployeeType, employeeLevel, setEmployeeLevel,
  buOptions = [], siteOptions = [], divisions = [],
  departments = [], positions = [], employeeLevels = [], onReloadBranches, onReloadSites,
}) => {
  const $ui = useAppUiText();
  const { typeNames } = useActiveChangeStatusTypeNames();
  const currentPosition = position !== undefined ? position : designation || "";

  // Stored employee types can be cased differently from the option list (e.g. "Full-Time"
  // vs "FULL-TIME"); match loosely and keep the saved value selectable when editing.
  const matchedEmployeeType = EMPLOYEE_TYPES.find((type) => employmentTypeKey(type) === employmentTypeKey(employeeType));
  const employeeTypeOptions = matchedEmployeeType
    ? EMPLOYEE_TYPES
    : employeeType
      ? [employeeType, ...EMPLOYEE_TYPES]
      : EMPLOYEE_TYPES;

  const handlePositionChange = (val: string) => {
    setPosition?.(val);
    setDesignation?.(val);
  };

  return (
    <>
      {/* Status Type - dynamically fetched from status setting */}
      <FieldRow label={$ui("Status Type")} required>
        <SearchableSelect
          options={typeNames}
          value={statusType}
          onChange={setStatusType}
          placeholder={$ui("Select Status Type")}
          searchPlaceholder="Search status..."
        />
      </FieldRow>

      {/* Effective Date */}
      <FieldRow label={$ui("Effective Date")} required>
        <DatePickerDMY
          value={effectiveDate}
          onChange={setEffectiveDate}
          required
          // One click selects today; day/month/year stay individually editable.
          commitPrefillOnFocus
          className="w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
        />
      </FieldRow>

      {/* BU / Business Unit */}
      <FieldRow label={$ui("BU")} required>
        <SearchableSelect
          options={buOptions.map((b) => ({ value: b.id, label: b.name }))}
          value={bu}
          onChange={(val) => setBu?.(val)}
          placeholder={$ui("Select Business Unit (BU)")}
          searchPlaceholder="Search BU..."
          showClear
        />
      </FieldRow>

      {/* Site */}
      <FieldRow label={$ui("Site")} required>
        <SearchableSelect
          options={siteOptions}
          value={site}
          onChange={setSite}
          placeholder={$ui("Select Site")}
          searchPlaceholder="Search site..."
          showClear
        />
      </FieldRow>

      {/* Division */}
      <FieldRow label={$ui("Division")}>
        <SearchableSelect
          options={divisions}
          value={division}
          onChange={(val) => setDivision?.(val)}
          placeholder={$ui("Select Division")}
          searchPlaceholder="Search division..."
          showClear
        />
      </FieldRow>

      {/* Department */}
      <FieldRow label={$ui("Department")}>
        <SearchableSelect
          options={departments}
          value={department}
          onChange={setDepartment}
          placeholder={$ui("Select Department")}
          searchPlaceholder="Search department..."
          showClear
        />
      </FieldRow>

      {/* Position */}
      <FieldRow label={$ui("Position")} required>
        <SearchableSelect
          options={positions}
          value={currentPosition}
          onChange={handlePositionChange}
          placeholder={$ui("Select Position")}
          searchPlaceholder="Search position..."
          showClear
        />
      </FieldRow>

      {/* Employee Type */}
      <FieldRow label={$ui("Employee Type")} required>
        <SearchableSelect
          options={employeeTypeOptions}
          value={matchedEmployeeType || employeeType}
          onChange={setEmployeeType}
          placeholder={$ui("Select Employee Type")}
          searchPlaceholder="Search type..."
        />
      </FieldRow>

      {/* Employee Level */}
      <FieldRow label={$ui("Employee Level")}>
        <SearchableSelect
          options={employeeLevels && employeeLevels.length > 0 ? employeeLevels : BU_DEFAULT_EMPLOYEE_LEVELS}
          value={employeeLevel}
          onChange={setEmployeeLevel}
          placeholder={$ui("Select Employee Level")}
          searchPlaceholder="Search employee level..."
          showClear
        />
      </FieldRow>
    </>
  );
};
