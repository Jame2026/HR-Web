import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import type { LeaveEntitlementBand, LeaveEntitlementSetting } from "../../services/leaveEntitlementRuleService";
import { FormRow, FormSelect, LeaveTypeSectionCard, type FormSelectOption } from "./LeaveTypeFormControls";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

interface LeaveEntitlementAddModalProps {
  initial: LeaveEntitlementSetting | null;
  leaveTypeOptions: FormSelectOption[];
  onDone: (setting: LeaveEntitlementSetting) => void;
  onClose: () => void;
}

const EMPTY_BAND: LeaveEntitlementBand = {
  from_month: 0,
  to_month: 0,
  annual_days: 0,
  monthly_days: 0,
  max_request_monthly: 0,
};

const COLUMNS: ReadonlyArray<{ key: keyof LeaveEntitlementBand; label: string; decimal: boolean; max: number }> = [
  { key: "from_month", label: "From Month", decimal: false, max: 600 },
  { key: "to_month", label: "To Month", decimal: false, max: 600 },
  { key: "annual_days", label: "Entitlement (Annually)", decimal: true, max: 366 },
  { key: "monthly_days", label: "Entitlement (Monthly)", decimal: true, max: 31 },
  { key: "max_request_monthly", label: "Max Request (Monthly)", decimal: true, max: 31 },
];

const CELL_INPUT_CLASS =
  "h-9 w-full min-w-[80px] rounded-lg border border-slate-300 bg-white px-3 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none dark:border-border dark:bg-background";

function bandError(bands: LeaveEntitlementBand[]): string | null {
  for (const band of bands) {
    if (band.to_month !== 0 && band.to_month < band.from_month) return "To Month must be 0 or not before From Month.";
  }
  return null;
}

export const LeaveEntitlementAddModal: React.FC<LeaveEntitlementAddModalProps> = ({
  initial,
  leaveTypeOptions,
  onDone,
  onClose,
}) => {
  const $ui = useAppUiText();
  const titleId = useId();
  const [leaveTypeCode, setLeaveTypeCode] = useState(initial?.leave_type_code ?? leaveTypeOptions[0]?.value ?? "");
  const [bands, setBands] = useState<LeaveEntitlementBand[]>(initial?.bands.length ? initial.bands : [EMPTY_BAND]);
  const error = bandError(bands);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const updateBand = (index: number, key: keyof LeaveEntitlementBand, raw: string, decimal: boolean, max: number) => {
    const num = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(num)) return;
    const value = Math.min(max, Math.max(0, decimal ? Math.round(num * 100) / 100 : Math.round(num)));
    setBands((prev) =>
      prev.map((band, i) => {
        if (i !== index) return band;
        const next = { ...band, [key]: value };
        if (key === "annual_days") next.monthly_days = Math.round((value / 12) * 100) / 100;
        return next;
      })
    );
  };

  const addBand = (index: number) => {
    setBands((prev) => {
      const previous = prev[index];
      const next = [...prev];
      next.splice(index + 1, 0, { ...EMPTY_BAND, from_month: previous.to_month > 0 ? previous.to_month + 1 : previous.from_month });
      return next.slice(0, 20);
    });
  };

  const removeBand = (index: number) => {
    setBands((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : [EMPTY_BAND]));
  };

  const content = (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white font-display shadow-2xl dark:bg-card"
      >
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <h2 id={titleId} className="sr-only">
            {$ui(initial ? "Edit Entitlement" : "Add Entitlement")}
          </h2>
          <LeaveTypeSectionCard title={initial ? "Edit Entitlement" : "Add Entitlement"}>
            <FormRow label="Leave Type" required htmlFor="entitlement-leave-type">
              <FormSelect
                id="entitlement-leave-type"
                value={leaveTypeCode}
                onChange={setLeaveTypeCode}
                options={leaveTypeOptions}
                disabled={Boolean(initial)}
              />
            </FormRow>
          </LeaveTypeSectionCard>

          <LeaveTypeSectionCard title="Entitlement Info">
            <div className="space-y-1.5">
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-border">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#fafafa] text-left text-xs text-slate-800 dark:bg-muted dark:text-slate-200">
                      {COLUMNS.map((column) => (
                        <th key={column.key} className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                          {$ui(column.label)}
                        </th>
                      ))}
                      <th className="w-20 border-b border-slate-200 px-3 py-2 dark:border-border" />
                    </tr>
                  </thead>
                  <tbody>
                    {bands.map((band, index) => (
                      <tr key={index} className="border-b border-slate-100 last:border-b-0 dark:border-border">
                        {COLUMNS.map((column) => (
                          <td key={column.key} className="px-3 py-2">
                            <LeaveTypeNumberInput
                              id={`entitlement-${column.key}-${index}`}
                              aria-label={$ui(column.label)}
                              allowDecimal={column.decimal}
                              min={0}
                              max={column.max}
                              value={band[column.key]}
                              onCommit={(raw) => updateBand(index, column.key, raw, column.decimal, column.max)}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                        ))}
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => addBand(index)}
                              disabled={bands.length >= 20}
                              aria-label={$ui("Add row")}
                              title={$ui("Add row")}
                              className="cursor-pointer text-[#2F80C8] hover:text-[#266eb0] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <AppIcon className="ri-add-circle-line text-base" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeBand(index)}
                              aria-label={$ui("Remove")}
                              title={$ui("Remove")}
                              className="cursor-pointer text-slate-500 hover:text-rose-500"
                            >
                              <AppIcon className="ri-delete-bin-line text-base" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={error ? "text-[12px] text-rose-600" : "text-[12px] text-slate-500"}>
                {$ui(
                  error ??
                    "Months of service. To Month 0 means no upper limit. Monthly fills in as Annually ÷ 12 and can be changed. Max Request 0 means no monthly limit."
                )}
              </p>
            </div>
          </LeaveTypeSectionCard>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-200 px-6 py-3 dark:border-border">
          <button
            type="button"
            disabled={!leaveTypeCode || Boolean(error)}
            onClick={() => onDone({ leave_type_code: leaveTypeCode, bands })}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#2F80C8] px-4 text-xs font-medium text-white transition-colors hover:bg-[#266eb0] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <AppIcon className="ri-save-line text-sm" />
            <span>{$ui("Done")}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-slate-200 px-4 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-300"
          >
            <AppIcon className="ri-close-line text-sm" />
            <span>{$ui("Discard")}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
};
