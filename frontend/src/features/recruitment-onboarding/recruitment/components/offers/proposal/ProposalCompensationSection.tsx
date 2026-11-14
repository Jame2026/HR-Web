import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface ProposalCompensationSectionProps {
  baseSalary: number | "";
  setBaseSalary: (v: number | "") => void;
  isBasedOnQualification: boolean;
  setIsBasedOnQualification: (v: boolean) => void;
  probationSalary: number | "";
  setProbationSalary: (v: number | "") => void;
  probationMonths: number;
  setProbationMonths: (v: number) => void;
  targetStartDate: string;
  setTargetStartDate: (v: string) => void;
}

export const ProposalCompensationSection = memo(function ProposalCompensationSection({
  baseSalary,
  setBaseSalary,
  isBasedOnQualification,
  setIsBasedOnQualification,
  probationSalary,
  setProbationSalary,
  probationMonths,
  setProbationMonths,
  targetStartDate,
  setTargetStartDate,
}: ProposalCompensationSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
        <i className="ri-wallet-3-line text-blue-600" />{$ui("Proposed Remuneration & Schedule")}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
        <div>
          <label className="text-xs font-semibold text-foreground block mb-1">{$ui("Gross Base Salary ($/mo)")}{!isBasedOnQualification && <span className="text-rose-500">*</span>}
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-muted-foreground font-bold">$</span>
            <input
              type="number"
              min="0"
              step="any"
              required={!isBasedOnQualification}
              placeholder={isBasedOnQualification ? $ui("e.g. 300 (or leave 0)") : "e.g. 800"}
              value={baseSalary}
              onChange={(e) => setBaseSalary(e.target.value === "" ? "" : Number(e.target.value))}
              className={`w-full pl-8 pr-3 py-2 border rounded-lg text-sm font-bold text-foreground focus:ring-2 focus:ring-blue-500 focus:outline-hidden ${
                isBasedOnQualification ? "border-blue-400 bg-blue-50/20" : "border-input"
              }`}
            />
          </div>
          <div className="mt-2">
            <label
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer select-none transition-all ${
                isBasedOnQualification
                  ? "bg-blue-50 border-blue-300 text-blue-800 shadow-2xs font-semibold"
                  : "bg-white border-border text-foreground hover:border-input hover:bg-accent"
              }`}
            >
              <input
                type="checkbox"
                checked={isBasedOnQualification}
                onChange={(e) => setIsBasedOnQualification(e.target.checked)}
                className="rounded border-input text-blue-600 focus:ring-blue-500 w-3.5 h-3.5 cursor-pointer"
              />
              <span>{$ui("Based on qualification")}</span>
            </label>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground block mb-1">{$ui("Probation Salary ($/mo)")}<span className="text-muted-foreground text-[10px]">{$ui("(Optional)")}</span>
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-muted-foreground font-bold">$</span>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="e.g. 700"
              value={probationSalary}
              onChange={(e) => setProbationSalary(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full pl-8 pr-3 py-2 border border-input rounded-lg text-sm font-medium text-foreground focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>
          <span className="text-[11px] text-muted-foreground block mt-2">{$ui("During probation period")}</span>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground block mb-1">{$ui("Probation Duration")}</label>
          <select
            value={probationMonths}
            onChange={(e) => setProbationMonths(Number(e.target.value))}
            className="w-full px-3 py-2 border border-input rounded-lg text-sm font-semibold text-foreground focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          >
            <option value={1}>{$ui("1 Month")}</option>
            <option value={2}>{$ui("2 Months")}</option>
            <option value={3}>{$ui("3 Months (Standard)")}</option>
            <option value={6}>{$ui("6 Months")}</option>
          </select>
          <span className="text-[11px] text-muted-foreground block mt-2">{$ui("Standard trial duration")}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-foreground block mb-1">{$ui("Target Commencement Date")}<span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            required
            value={targetStartDate}
            onChange={(e) => setTargetStartDate(e.target.value)}
            className="w-full px-3 py-2 border border-input rounded-lg text-sm font-semibold text-foreground focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground block mb-1">{$ui("Working Schedule")}</label>
          <input
            type="text"
            readOnly
            value="Monday to Saturday Half (8:00 am – 5:00 pm)"
            className="w-full px-3 py-2 bg-muted border border-input rounded-lg text-sm font-medium text-foreground"
          />
        </div>
      </div>
    </div>
  );
});
