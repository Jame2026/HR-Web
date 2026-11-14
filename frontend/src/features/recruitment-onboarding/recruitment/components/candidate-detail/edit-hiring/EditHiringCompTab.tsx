import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EditHiringFormData } from "./types";

interface EditHiringCompTabProps {
  formData: EditHiringFormData;
  onChange: (field: keyof EditHiringFormData, value: string) => void;
}

export const EditHiringCompTab = memo(function EditHiringCompTab({
  formData,
  onChange,
}: EditHiringCompTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/90 via-blue-50/40 to-white border border-emerald-200/80 flex items-start gap-3.5 shadow-2xs">
        <div className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-xs">
          <i className="ri-money-dollar-circle-line text-lg" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black text-foreground tracking-wide">{$ui("Compensation, Tax & Payroll Setup")}</h3>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/60">{$ui("Step 4 of 5")}</span>
          </div>
          <p className="text-[11px] text-foreground font-medium mt-0.5 leading-relaxed">{$ui("Base monthly salary, residency tax rate, monthly allowances, bank account disbursement, and NSSF registration.")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Basic Salary */}
        <div>
          <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Basic Salary (USD $)")}</label>
          <div className="relative">
            <span className="absolute left-3.5 top-2.5 text-xs font-bold text-muted-foreground">
              $
            </span>
            <input
              type="number"
              step="0.01"
              value={formData.basic_salary}
              onChange={(e) => onChange("basic_salary", e.target.value)}
              placeholder="e.g. 850.00"
              className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Tax Method */}
        <div>
          <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Tax Method")}</label>
          <select
            value={formData.tax_method}
            onChange={(e) => onChange("tax_method", e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
          >
            <option value="Resident">{$ui("Resident (Progressive 0% - 20%)")}</option>
            <option value="Non-resident">{$ui("Non-resident (Flat 20%)")}</option>
            <option value="Standard">{$ui("Standard Cambodian Payroll Tax")}</option>
            <option value="Gross">{$ui("Gross Up")}</option>
            <option value="Net">{$ui("Net Guaranteed")}</option>
          </select>
        </div>

        {/* Allowance */}
        <div className="md:col-span-2">
          <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Allowance & Monthly Benefits")}</label>
          <input
            type="text"
            value={formData.allowance}
            onChange={(e) => onChange("allowance", e.target.value)}
            placeholder={$ui("e.g. $50 Food Allowance + $30 Transport Allowance")}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
          />
        </div>

        {/* Bank Account */}
        <div>
          <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Bank Account Number & Bank Name")}</label>
          <input
            type="text"
            value={formData.bank_account_number}
            onChange={(e) => onChange("bank_account_number", e.target.value)}
            placeholder={$ui("e.g. 001 234 567 (ABA Bank)")}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary"
          />
        </div>

        {/* NSSF Number */}
        <div>
          <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("NSSF Number (National Social Security Fund)")}</label>
          <input
            type="text"
            value={formData.nssf_number}
            onChange={(e) => onChange("nssf_number", e.target.value)}
            placeholder={$ui("e.g. NSSF-88291039")}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary"
          />
        </div>
      </div>
    </div>
  );
});
