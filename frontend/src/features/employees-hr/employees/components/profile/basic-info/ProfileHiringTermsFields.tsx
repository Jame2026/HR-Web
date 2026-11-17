import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import type { BasicInfoSectionProps } from "./types";
import { formatDMY } from "../../../dateUtils";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { getCurrentDmyDatePlaceholder } from "@/components/common/datePlaceholders";
import {
  getContractPeriodMonths,
  calculateContractEndDate,
  formatIsoToDmy,
} from "../../../utils/contractDateUtils";

export const ProfileHiringTermsFields = memo(function ProfileHiringTermsFields({
  employee,
  form,
  setForm,
  editing,
}: BasicInfoSectionProps) {
  const $ui = useAppUiText();
  const effectiveStartDate =
    form.contract_effective_date || form.start_date || form.join_date || "";

  const periodMonths = useMemo(
    () => getContractPeriodMonths(form.contract_type),
    [form.contract_type]
  );

  const predictedEndIso = useMemo(() => {
    if (!effectiveStartDate || !periodMonths || periodMonths <= 0) return "";
    return calculateContractEndDate(effectiveStartDate, periodMonths);
  }, [effectiveStartDate, periodMonths]);

  const predictedEndDmy = useMemo(() => {
    if (!predictedEndIso) return "";
    return formatIsoToDmy(predictedEndIso);
  }, [predictedEndIso]);

  const endDatePlaceholder = useMemo(() => {
    if (form.contract_type) {
      const lower = form.contract_type.toLowerCase().trim();
      if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
        return getCurrentDmyDatePlaceholder();
      }
    }
    if (predictedEndDmy) return predictedEndDmy;
    if (effectiveStartDate) return formatIsoToDmy(effectiveStartDate);
    return getCurrentDmyDatePlaceholder();
  }, [form.contract_type, predictedEndDmy, effectiveStartDate]);

  const handleContractTypeChange = (val: string) => {
    const next = { ...form, contract_type: val };
    const lower = val.toLowerCase().trim();
    if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
      next.contract_end_date = "";
      next.fdc_end_date = "";
      setForm(next);
      return;
    }
    const months = getContractPeriodMonths(val);
    const start = next.contract_effective_date || next.start_date || next.join_date;
    if (months && months > 0 && start) {
      const computedEnd = calculateContractEndDate(start, months);
      if (computedEnd) {
        next.contract_end_date = computedEnd;
        next.fdc_end_date = computedEnd;
      }
    }
    setForm(next);
  };

  const handleStartDateChange = (iso: string) => {
    const next = { ...form, contract_effective_date: iso };
    if (form.contract_type && iso) {
      const lower = form.contract_type.toLowerCase().trim();
      if (!lower.includes("udc") && !lower.includes("permanent") && !lower.includes("unfixed")) {
        const months = getContractPeriodMonths(form.contract_type);
        if (months && months > 0) {
          const computedEnd = calculateContractEndDate(iso, months);
          if (computedEnd) {
            next.contract_end_date = computedEnd;
            next.fdc_end_date = computedEnd;
          }
        }
      }
    }
    setForm(next);
  };

  return (
    <>
      {/* Contract Type & Terms */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Contract Type & Terms")}</label>
        {editing ? (
          <div className="space-y-1.5">
            <select
              value={form.contract_type || "Internship"}
              onChange={(e) => handleContractTypeChange(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
            >
              <option value="Internship">{$ui("Internship")}</option>
              <option value="FDC">{$ui("Fixed Duration Contract (FDC)")}</option>
              <option value="UDC">{$ui("Undetermined Duration (UDC)")}</option>
              <option value="Probation">{$ui("Probation")}</option>
              <option value="Part-Time">{$ui("Part-Time")}</option>
              <option value="Consultant">{$ui("Consultant")}</option>
            </select>
            <input
              type="text"
              placeholder={$ui("Contract remarks / notes")}
              value={form.contract_remark || ""}
              onChange={(e) => setForm({ ...form, contract_remark: e.target.value })}
              className="w-full px-2.5 py-1 rounded-lg border border-input text-xs focus:outline-none focus:border-primary"
            />
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-blue-50 text-primary border border-blue-200 text-xs font-bold">
              {employee.contract_type || $ui("Internship")}
            </span>
            {employee.contract_remark && (
              <span className="text-xs text-muted-foreground font-medium">
                ({employee.contract_remark})
              </span>
            )}
          </div>
        )}
      </div>

      {/* Contract Window */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Contract Duration Window")}</label>
        {editing ? (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] text-muted-foreground block mb-0.5">{$ui("Start")}</span>
              <DatePickerDMY
                value={form.contract_effective_date || form.start_date || form.join_date || ""}
                onChange={handleStartDateChange}
                className="w-full px-2 py-1 rounded-lg border border-input text-xs font-mono focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground block mb-0.5">{$ui("End")}</span>
              <DatePickerDMY
                placeholder={$ui(endDatePlaceholder)}
                value={form.contract_end_date || form.fdc_end_date || ""}
                onChange={(iso) => setForm({ ...form, contract_end_date: iso, fdc_end_date: iso })}
                className="w-full px-2 py-1 rounded-lg border border-input text-xs font-mono focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        ) : (
          <p className="text-xs text-foreground font-mono font-bold">
            {$ui(formatDMY(employee.contract_effective_date || employee.start_date || employee.join_date))}{" "}{$ui("to")}{$ui(formatDMY(employee.contract_end_date || employee.fdc_end_date))}
          </p>
        )}
      </div>

      {/* Working Hours */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Working Hours")}</label>
        {editing ? (
          <input
            value={form.working_hour || "8:00 AM - 5:00 PM (44 hrs/wk)"}
            onChange={(e) => setForm({ ...form, working_hour: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-medium focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-medium">
            {employee.working_hour || $ui("8:00 AM - 5:00 PM (44 hrs/wk)")}
          </p>
        )}
      </div>

      {/* Working Schedule */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Working Schedule")}</label>
        {editing ? (
          <input
            value={form.total_working_days || "5.5 Days/Week (Mon - Sat Noon)"}
            onChange={(e) => setForm({ ...form, total_working_days: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-medium focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-medium">
            {employee.total_working_days || $ui("5.5 Days/Week (Mon - Sat Noon)")}
          </p>
        )}
      </div>

      {/* Working Location */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Work Location / Site")}</label>
        {editing ? (
          <input
            value={form.site || form.working_location || "Phnom Penh"}
            onChange={(e) =>
              setForm({ ...form, site: e.target.value, working_location: e.target.value })
            }
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-medium focus:outline-none focus:border-primary"
          />
        ) : (
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <i className="ri-map-pin-2-line text-emerald-600" />
            <span>
              {employee.site ||
                employee.working_location ||
                employee.work_locations?.name ||
                employee.branches?.name ||
                $ui("Phnom Penh")}
            </span>
          </div>
        )}
      </div>
    </>
  );
});
