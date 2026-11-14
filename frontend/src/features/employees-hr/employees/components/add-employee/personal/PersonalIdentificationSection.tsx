import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

export const PersonalIdentificationSection = memo(function PersonalIdentificationSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const handleAdd = () => {
    const current = form.identifications || [];
    onChange("identifications", [
      ...current,
      {
        identification_type: "National ID Card",
        identification_number: "",
        expiration_date: "",
      },
    ]);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.identifications || [])];
    updated.splice(idx, 1);
    onChange("identifications", updated);
  };

  return (
    <div className="pt-4 border-t border-border w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Identification Info")}</h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title={$ui("Add Identification")}
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-3">
            {form.identifications && form.identifications.length > 0 ? (
              form.identifications.map((idItem, idx) => (
                <HistoryEntry key={idx} title={$ui("Identification")} index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label={$ui("Identification Type")}>
                    <select
                      value={idItem.identification_type}
                      onChange={(e) => {
                        const updated = [...(form.identifications || [])];
                        updated[idx] = { ...updated[idx], identification_type: e.target.value };
                        onChange("identifications", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-semibold focus:outline-none focus:border-primary"
                    >
                      <option value="National ID Card">{$ui("National ID Card")}</option>
                      <option value="Passport">{$ui("Passport")}</option>
                      <option value="Driver License">{$ui("Driver License")}</option>
                      <option value="Work Permit">{$ui("Work Permit")}</option>
                      <option value="NSSF Card">{$ui("NSSF Card")}</option>
                    </select>
                  </HistoryField>
                  <HistoryField label={$ui("Identification Number")}>
                    <input
                      type="text"
                      value={idItem.identification_number}
                      onChange={(e) => {
                        const updated = [...(form.identifications || [])];
                        updated[idx] = { ...updated[idx], identification_number: e.target.value };
                        onChange("identifications", updated);
                        if (idx === 0) {
                          onChange("national_id_number", e.target.value);
                        }
                      }}
                      placeholder="e.g. 010123456"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-mono font-bold focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Expiration Date")}>
                    <DatePickerDMY
                      value={idItem.expiration_date}
                      onChange={(iso) => {
                        const updated = [...(form.identifications || [])];
                        updated[idx] = { ...updated[idx], expiration_date: iso };
                        onChange("identifications", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="border border-dashed border-border bg-muted px-3 py-4 text-xs text-center text-muted-foreground">{$ui("Empty Identifications")}</div>
            )}
          </div>
    </div>
  );
});
