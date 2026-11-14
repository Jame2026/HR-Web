import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeNssfInfo } from "../../../types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { PersonalNssfStatusFields } from "./PersonalNssfStatusFields";

interface PersonalNssfFieldsProps {
  nssf: EmployeeNssfInfo;
  updateNssf: (field: keyof EmployeeNssfInfo, value: any) => void;
}

export const PersonalNssfFields = memo(function PersonalNssfFields({
  nssf,
  updateNssf,
}: PersonalNssfFieldsProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wide">{$ui("NSSF INFO")}</h3>

        <div className="space-y-3 max-w-4xl">
          {/* Identity Code of Worker */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("Identity Code of Worker")}<span className="text-rose-500">*</span>
            </label>
            <div className="md:col-span-8">
              <input
                type="text"
                required
                value={nssf.identity_code || ""}
                onChange={(e) => updateNssf("identity_code", e.target.value)}
                placeholder={$ui("Identity Code of Worker")}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* NSSF Joining Date */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("NSSF Joining Date")}<span className="text-rose-500">*</span>
            </label>
            <div className="md:col-span-8">
              <DatePickerDMY
                required
                value={nssf.joining_date || ""}
                onChange={(iso) => updateNssf("joining_date", iso)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* First Name & Last Name (Latin) */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("First Name")}<span className="text-rose-500">*</span>
            </label>
            <div className="md:col-span-8">
              <input
                type="text"
                required
                value={nssf.first_name_latin || ""}
                onChange={(e) => updateNssf("first_name_latin", e.target.value)}
                placeholder={$ui("First Name")}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("Last Name")}<span className="text-rose-500">*</span>
            </label>
            <div className="md:col-span-8">
              <input
                type="text"
                required
                value={nssf.last_name_latin || ""}
                onChange={(e) => updateNssf("last_name_latin", e.target.value)}
                placeholder={$ui("Last Name")}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* First Name in Khmer & Last Name in Khmer */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("First Name in Khmer")}</label>
            <div className="md:col-span-8">
              <input
                type="text"
                value={nssf.first_name_kh || ""}
                onChange={(e) => updateNssf("first_name_kh", e.target.value)}
                placeholder={$ui("First Name in Khmer")}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("Last Name in Khmer")}</label>
            <div className="md:col-span-8">
              <input
                type="text"
                value={nssf.last_name_kh || ""}
                onChange={(e) => updateNssf("last_name_kh", e.target.value)}
                placeholder={$ui("Last Name in Khmer")}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Monthly Wage Type & Monthly Wage */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("Monthly Wage Type")}<span className="text-rose-500">*</span>
            </label>
            <div className="md:col-span-8">
              <select
                value={nssf.monthly_wage_type || "Formula"}
                onChange={(e) => updateNssf("monthly_wage_type", e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input bg-white text-foreground focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="Formula">{$ui("Formula")}</option>
                <option value="Gross Salary">{$ui("Gross Salary")}</option>
                <option value="Net Salary">{$ui("Net Salary")}</option>
                <option value="Fixed Rate">{$ui("Fixed Rate")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("Monthly Wage")}<span className="text-rose-500">*</span>
            </label>
            <div className="md:col-span-8">
              <select
                value={nssf.monthly_wage || "Taxable Salary"}
                onChange={(e) => updateNssf("monthly_wage", e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input bg-white text-foreground focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="Taxable Salary">{$ui("Taxable Salary")}</option>
                <option value="Basic Salary">{$ui("Basic Salary")}</option>
                <option value="Gross Salary">{$ui("Gross Salary")}</option>
                <option value="Actual Earnings">{$ui("Actual Earnings")}</option>
              </select>
            </div>
          </div>

          {/* Seniority Pension Fund Payment */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4">{$ui("Seniority Pension Fund Payment")}</label>
            <div className="md:col-span-8">
              <input
                type="text"
                value={nssf.seniority_pension_fund || ""}
                onChange={(e) => updateNssf("seniority_pension_fund", e.target.value)}
                placeholder={$ui("Seniority Pension Fund Payment")}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Remark */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-start gap-2">
            <label className="md:col-span-4 text-xs font-medium text-foreground md:text-right md:pr-4 md:pt-2">{$ui("Remark")}</label>
            <div className="md:col-span-8">
              <textarea
                rows={3}
                value={nssf.remark || ""}
                onChange={(e) => updateNssf("remark", e.target.value)}
                placeholder={$ui("Remark")}
                className="w-full px-3 py-2 text-xs rounded-lg border border-input text-foreground focus:outline-none focus:border-primary resize-y"
              />
            </div>
          </div>
        </div>
      </div>

      <PersonalNssfStatusFields nssf={nssf} updateNssf={updateNssf} />
    </div>
  );
});
