import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React, { useMemo, useState } from "react";
import type { LeaveEntitlementTargetType } from "../../services/leaveEntitlementRuleService";
import { ADD_BUTTON_CLASS, FORM_INPUT_CLASS, FormRow, FormSelect, LeaveTypeSectionCard } from "./LeaveTypeFormControls";

export interface EntitlementEmployee {
  id: string;
  employee_code?: string | null;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  nationality?: string | null;
  contract_type?: string | null;
  department?: string | null;
}

interface LeaveEntitlementEmployeesTabProps {
  targetType: LeaveEntitlementTargetType;
  values: string[];
  onTargetTypeChange: (type: LeaveEntitlementTargetType) => void;
  onValuesChange: (values: string[]) => void;
  employees: EntitlementEmployee[];
}

const LOCAL_TOKENS = ["khmer", "cambodian", "cambodia", "local"];
const FOREIGN_TOKENS = ["expat", "foreigner", "non-cambodian", "foreign"];

function fieldFor(type: LeaveEntitlementTargetType, emp: EntitlementEmployee): string {
  if (type === "nationality") return (emp.nationality || "Khmer").trim().toLowerCase();
  if (type === "contract") return (emp.contract_type || "").trim().toLowerCase();
  if (type === "department") return (emp.department || "").trim().toLowerCase();
  return "";
}

function matchesEntitlementTarget(
  type: LeaveEntitlementTargetType,
  values: string[],
  emp: EntitlementEmployee
): boolean {
  if (type === "all") return true;
  const field = fieldFor(type, emp);
  return values.some((raw) => {
    const value = raw.trim().toLowerCase();
    if (!value) return false;
    if (type === "nationality" && FOREIGN_TOKENS.includes(value)) return !LOCAL_TOKENS.includes(field);
    if (type === "nationality" && LOCAL_TOKENS.includes(value)) return LOCAL_TOKENS.includes(field);
    return field === value;
  });
}

function employeeName(emp: EntitlementEmployee): string {
  return emp.full_name?.trim() || [emp.first_name, emp.last_name].filter(Boolean).join(" ") || emp.id;
}

const TARGET_OPTIONS: ReadonlyArray<{ value: LeaveEntitlementTargetType; label: string }> = [
  { value: "all", label: "All employees" },
  { value: "nationality", label: "Nationality" },
  { value: "contract", label: "Contract type" },
  { value: "department", label: "Department" },
];

export const LeaveEntitlementEmployeesTab: React.FC<LeaveEntitlementEmployeesTabProps> = ({
  targetType,
  values,
  onTargetTypeChange,
  onValuesChange,
  employees,
}) => {
  const $ui = useAppUiText();
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");

  const suggestions = useMemo(() => {
    if (targetType === "all") return [];
    const seen = new Map<string, string>();
    for (const emp of employees) {
      const raw =
        targetType === "nationality" ? emp.nationality : targetType === "contract" ? emp.contract_type : emp.department;
      const value = raw?.trim();
      if (value && !seen.has(value.toLowerCase())) seen.set(value.toLowerCase(), value);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }, [employees, targetType]);

  const matched = useMemo(
    () => employees.filter((emp) => matchesEntitlementTarget(targetType, values, emp)),
    [employees, targetType, values]
  );
  const needle = search.trim().toLowerCase();
  const visible = needle
    ? matched.filter((emp) =>
        [employeeName(emp), emp.employee_code, emp.department, emp.contract_type, emp.nationality]
          .filter(Boolean)
          .some((text) => String(text).toLowerCase().includes(needle))
      )
    : matched;

  const addValue = (value: string) => {
    const next = value.trim();
    if (!next || values.some((item) => item.toLowerCase() === next.toLowerCase())) return;
    onValuesChange([...values, next]);
    setDraft("");
  };

  return (
    <div className="space-y-8">
      <LeaveTypeSectionCard title="Applies To">
        <div className="space-y-4">
          <FormRow label="Employees" htmlFor="entitlement-target-type">
            <FormSelect
              id="entitlement-target-type"
              value={targetType}
              onChange={(val) => {
                onTargetTypeChange(val as LeaveEntitlementTargetType);
                onValuesChange([]);
              }}
              options={TARGET_OPTIONS}
            />
          </FormRow>

          {targetType !== "all" && (
            <FormRow label="Matching Values" htmlFor="entitlement-target-value" alignTop>
              <div className="space-y-2">
                <div className="flex max-w-[460px] gap-2">
                  <input
                    id="entitlement-target-value"
                    list="entitlement-target-suggestions"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addValue(draft);
                      }
                    }}
                    placeholder={$ui("Type or pick a value")}
                    className={FORM_INPUT_CLASS}
                  />
                  <datalist id="entitlement-target-suggestions">
                    {suggestions.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                  <button type="button" onClick={() => addValue(draft)} className={`${ADD_BUTTON_CLASS} h-9`}>
                    <AppIcon className="ri-add-circle-line text-sm" />
                    <span>{$ui("Add")}</span>
                  </button>
                </div>
                {values.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {values.map((value) => (
                      <span
                        key={value}
                        className="inline-flex items-center gap-1 rounded-md bg-[#eaf3fb] px-2 py-1 text-[12px] text-[#2F80C8]"
                      >
                        {value}
                        <button
                          type="button"
                          onClick={() => onValuesChange(values.filter((item) => item !== value))}
                          aria-label={`${$ui("Remove")} ${value}`}
                          className="cursor-pointer text-[#2F80C8]/70 hover:text-rose-500"
                        >
                          <AppIcon className="ri-close-line text-xs" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px] text-amber-700">{$ui("Add at least one value, or no employee will match.")}</p>
                )}
              </div>
            </FormRow>
          )}
        </div>
      </LeaveTypeSectionCard>

      <LeaveTypeSectionCard title="Employees">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] text-slate-700 dark:text-slate-300">
              {$ui("{{count}} employees match this rule", { count: matched.length })}
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={$ui("Search employee")}
              aria-label={$ui("Search employee")}
              className="h-8 w-[240px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-[#2F80C8] focus:outline-none dark:border-border dark:bg-background dark:text-slate-200"
            />
          </div>
          <div className="max-h-[420px] overflow-auto rounded-lg border border-slate-200 dark:border-border">
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0">
                <tr className="bg-[#fafafa] text-left text-xs text-slate-800 dark:bg-muted dark:text-slate-200">
                  <th className="w-14 border-b border-slate-200 px-3 py-2 font-semibold">{$ui("No.")}</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold">{$ui("Employee")}</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold">{$ui("Nationality")}</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold">{$ui("Contract Type")}</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold">{$ui("Department")}</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-2.5 text-center text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                      {$ui("No records found")}
                    </td>
                  </tr>
                ) : (
                  visible.map((emp, index) => (
                    <tr key={emp.id} className="border-b border-slate-100 last:border-b-0 dark:border-border">
                      <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{index + 1}</td>
                      <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                        {employeeName(emp)}
                        {emp.employee_code && <span className="ml-1.5 text-slate-400">{emp.employee_code}</span>}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{emp.nationality || "—"}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{emp.contract_type || "—"}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{emp.department || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </LeaveTypeSectionCard>
    </div>
  );
};
