import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { EMPLOYEE_TYPES, type ChangeStatusOrgFieldsProps } from "./types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { BU_DEFAULT_EMPLOYEE_LEVELS } from "../../constants";
import { FieldRow } from "./FieldRow";
import { useActiveChangeStatusTypeNames } from "@/features/employees-hr/status-changes/settings/useChangeStatusTypes";

export const ChangeStatusOrgFields: React.FC<ChangeStatusOrgFieldsProps> = ({
  statusType, setStatusType, effectiveDate, setEffectiveDate,
  bu = "", setBu, site, setSite, division = "", setDivision,
  department, setDepartment, position, setPosition,
  designation, setDesignation, employeeType, setEmployeeType, employeeLevel, setEmployeeLevel,
  buOptions = [], siteOptions = [], divisions = [],
  departments = [], positions = [], employeeLevels = [], onReloadBranches, onReloadSites,
}) => {
  const $ui = useAppUiText();
  const { typeNames, refreshTypes } = useActiveChangeStatusTypeNames();
  const currentPosition = position !== undefined ? position : designation || "";

  const handlePositionChange = (val: string) => {
    setPosition?.(val);
    setDesignation?.(val);
  };

  const handleRefreshStatusTypes = () => {
    refreshTypes();
    if (typeNames.length > 0 && !typeNames.includes(statusType)) {
      setStatusType(typeNames[0]);
    }
  };

  return (
    <>
      {/* Status Type - dynamically fetched from status setting */}
      <FieldRow label={$ui("Status Type")} required>
        <div className="flex items-center gap-1.5">
          <div className="flex-1">
            <SearchableSelect
              options={typeNames}
              value={statusType}
              onChange={setStatusType}
              placeholder={$ui("Select Status Type")}
              searchPlaceholder="Search status..."
            />
          </div>
          <button
            type="button"
            onClick={handleRefreshStatusTypes}
            title={$ui("Refresh Status Types from Settings")}
            className="p-1.5 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 rounded border border-border hover:bg-accent cursor-pointer shrink-0"
          >
            <i className="ri-refresh-line text-xs" />
          </button>
        </div>
      </FieldRow>

      {/* Effective Date */}
      <FieldRow label={$ui("Effective Date")} required>
        <DatePickerDMY
          value={effectiveDate}
          onChange={setEffectiveDate}
          required
          className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-[#0284c7]"
        />
      </FieldRow>

      {/* BU / Business Unit */}
      <FieldRow label={$ui("BU")} required>
        <div className="flex items-center gap-1.5">
          <div className="flex-1">
            <SearchableSelect
              options={buOptions.map((b) => ({ value: b.name, label: b.name }))}
              value={bu}
              onChange={(val) => setBu?.(val)}
              placeholder={$ui("Select Business Unit (BU)")}
              searchPlaceholder="Search BU..."
              showClear
            />
          </div>
          <button
            type="button"
            onClick={onReloadBranches}
            title={$ui("Reload Business Units")}
            className="p-1.5 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 rounded border border-border hover:bg-accent cursor-pointer shrink-0"
          >
            <i className="ri-refresh-line text-xs" />
          </button>
        </div>
      </FieldRow>

      {/* Site */}
      <FieldRow label={$ui("Site")} required>
        <div className="flex items-center gap-1.5">
          <div className="flex-1">
            <SearchableSelect
              options={siteOptions}
              value={site}
              onChange={setSite}
              placeholder={$ui("Select Site")}
              searchPlaceholder="Search site..."
              showClear
            />
          </div>
          {onReloadSites && (
            <button
              type="button"
              onClick={onReloadSites}
              title={$ui("Reload Sites")}
              className="p-1.5 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 rounded border border-border hover:bg-accent cursor-pointer shrink-0"
            >
              <i className="ri-refresh-line text-xs" />
            </button>
          )}
        </div>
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
          options={EMPLOYEE_TYPES}
          value={employeeType}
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
