import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useId, type RefObject } from "react";
import { SALARY_TYPES } from "./types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatKhmerFullName, formatEmployeeDesignation } from "@/shared/lib/employeeName";
import { HeadOfDivisionDepartmentSelect } from "../HeadOfDivisionDepartmentSelect";
import { FieldRow } from "./FieldRow";

interface Props {
  supervisor: string;
  setSupervisor: (value: string, employeeId?: string) => void;
  headOfDepartment: string;
  headOfDepartmentId: string;
  setHeadOfDepartment: (value: string) => void;
  setHeadOfDepartmentId: (value: string) => void;
  isSupervisorDropdownOpen: boolean;
  setIsSupervisorDropdownOpen: (value: boolean) => void;
  supervisorDropdownRef: RefObject<HTMLDivElement | null>;
  supervisorOptions: any[];
  salaryType: string;
  setSalaryType: (value: string) => void;
  salary: string;
  setSalary: (value: string) => void;
  contractType?: string;
  setContractType?: (value: string) => void;
  contractTypes?: string[];
  salaryAfterProbation?: string;
  setSalaryAfterProbation?: (value: string) => void;
  remark: string;
  setRemark: (value: string) => void;
}

export const ChangeStatusCompFields: React.FC<Props> = ({
  supervisor,
  setSupervisor,
  headOfDepartment,
  headOfDepartmentId,
  setHeadOfDepartment,
  setHeadOfDepartmentId,
  isSupervisorDropdownOpen,
  setIsSupervisorDropdownOpen,
  supervisorDropdownRef,
  supervisorOptions,
  salaryType,
  setSalaryType,
  salary,
  setSalary,
  remark,
  setRemark,
}) => {
  const $ui = useAppUiText();
  const fieldId = useId();
  return (
    <>
      <FieldRow label={$ui("Supervisor Name")}>
        <div className="w-full relative" ref={supervisorDropdownRef}>
          <div className="relative flex items-center">
            <input
              type="text"
              value={supervisor}
              onChange={(event) => {
                setSupervisor(event.target.value);
                setIsSupervisorDropdownOpen(true);
              }}
              onFocus={() => setIsSupervisorDropdownOpen(true)}
              placeholder={$ui("Search...")}
              className="w-full !pl-10 pr-10 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
            />
            <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none" />
            <div className="absolute right-3 flex items-center gap-1.5">
              {supervisor && (
                <button
                  type="button"
                  onClick={() => setSupervisor("")}
                  className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  title={$ui("Clear supervisor")}
                >
                  <i className="ri-close-line text-sm" />
                </button>
              )}
              <i className="ri-arrow-down-s-line text-slate-400 text-base pointer-events-none" />
            </div>
          </div>

          {isSupervisorDropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-popover border border-border rounded-xl shadow-xl max-h-52 overflow-y-auto z-30 py-1">
              {supervisorOptions
                .filter((option) => {
                  const query = supervisor.trim().toLowerCase();
                  if (!query) return true;
                  return formatKhmerFullName(option).toLowerCase().includes(query);
                })
                .map((option) => {
                  const fullName = formatKhmerFullName(option);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        setSupervisor(fullName, option.id);
                        setIsSupervisorDropdownOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-accent cursor-pointer flex items-center justify-between"
                    >
                      <span>{fullName}</span>
                      <span className="text-[10px] text-muted-foreground">{formatEmployeeDesignation(option) || option.department || ""}</span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      </FieldRow>

      <FieldRow label={$ui("Head of Div. / Depart.")}>
        <div className="w-full">
          <HeadOfDivisionDepartmentSelect
            name={headOfDepartment}
            headId={headOfDepartmentId}
            managers={supervisorOptions}
            onChange={(name, headId) => {
              setHeadOfDepartment(name);
              setHeadOfDepartmentId(headId);
            }}
          />
        </div>
      </FieldRow>

      <FieldRow label={$ui("Salary Type")} required>
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchableSelect
            options={SALARY_TYPES}
            value={salaryType}
            onChange={setSalaryType}
            placeholder={$ui("Select Salary Type")}
          />
          <input
            type="number"
            step="any"
            min="0"
            value={salary}
            onChange={(event) => setSalary(event.target.value)}
            placeholder={$ui("Salary Rate ($)")}
            className="w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
          />
        </div>
      </FieldRow>

      <FieldRow label={$ui("Remark")}>
        <div className="w-full">
          <textarea
            rows={2}
            value={remark}
            onChange={(event) => setRemark(event.target.value)}
            placeholder={$ui("Remark")}
            className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
          />
        </div>
      </FieldRow>
    </>
  );
};
