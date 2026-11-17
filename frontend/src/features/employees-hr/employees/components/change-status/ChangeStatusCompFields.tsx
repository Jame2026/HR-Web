import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useId, type RefObject } from "react";
import { SALARY_TYPES } from "./types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { HeadOfDivisionDepartmentSelect } from "../../HeadOfDivisionDepartmentSelect";

interface Props {
  supervisor: string;
  setSupervisor: (value: string) => void;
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
  contractType: string;
  setContractType: (value: string) => void;
  contractTypes: string[];
  salaryAfterProbation: string;
  setSalaryAfterProbation: (value: string) => void;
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
  contractType, setContractType, contractTypes,
  salaryAfterProbation, setSalaryAfterProbation,
  remark,
  setRemark,
}) => {
  const $ui = useAppUiText();
  const fieldId = useId();
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
        <label className="md:col-span-3 text-xs font-medium text-foreground md:text-right pr-2">{$ui("Supervisor Name")}</label>
        <div className="md:col-span-9 relative" ref={supervisorDropdownRef}>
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
              className="w-full px-3 py-1.5 pr-14 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-[#0284c7]"
            />
            <div className="absolute right-2 flex items-center gap-1">
              {supervisor && (
                <button
                  type="button"
                  onClick={() => setSupervisor("")}
                  className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                  title={$ui("Clear supervisor")}
                >
                  <i className="ri-close-line text-xs" />
                </button>
              )}
              <i className="ri-arrow-down-s-line text-muted-foreground text-xs pointer-events-none" />
            </div>
          </div>

          {isSupervisorDropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-border rounded-md shadow-xl max-h-48 overflow-y-auto z-30 py-1">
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
                        setSupervisor(fullName);
                        setIsSupervisorDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-accent cursor-pointer flex items-center justify-between"
                    >
                      <span>{fullName}</span>
                      <span className="text-[10px] text-muted-foreground">{option.role || option.department || ""}</span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
        <label className="md:col-span-3 text-xs font-medium text-foreground md:text-right pr-2">{$ui("Head of Div. / Depart.")}</label>
        <div className="md:col-span-9">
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
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
        <label htmlFor={`${fieldId}-contract`} className="md:col-span-3 text-xs font-medium text-foreground md:text-right pr-2">{$ui("Contract Type")}</label>
        <div className="md:col-span-9">
          <SearchableSelect
            id={`${fieldId}-contract`}
            options={contractTypes}
            value={contractType}
            onChange={setContractType}
            placeholder={$ui("Select Contract Type")}
            searchPlaceholder="Search contract type..."
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
        <label className="md:col-span-3 text-xs font-medium text-foreground md:text-right pr-2">{$ui("Salary Type")}<span className="text-rose-500">*</span>
        </label>
        <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-2">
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
            className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-[#0284c7]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
        <label htmlFor={`${fieldId}-salary-after`} className="md:col-span-3 text-xs font-medium text-foreground md:text-right pr-2">{$ui("Salary After Probation ($)")}</label>
        <div className="md:col-span-9">
          <input
            id={`${fieldId}-salary-after`}
            type="number"
            min="0"
            step="0.01"
            value={salaryAfterProbation}
            onChange={(event) => setSalaryAfterProbation(event.target.value)}
            placeholder={$ui("Salary After Probation ($)")}
            className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-[#0284c7]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
        <label className="md:col-span-3 text-xs font-medium text-foreground md:text-right pr-2 pt-1.5">{$ui("Remark")}</label>
        <div className="md:col-span-9">
          <textarea
            rows={2}
            value={remark}
            onChange={(event) => setRemark(event.target.value)}
            placeholder={$ui("Remark")}
            className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-[#0284c7]"
          />
        </div>
      </div>
    </>
  );
};
