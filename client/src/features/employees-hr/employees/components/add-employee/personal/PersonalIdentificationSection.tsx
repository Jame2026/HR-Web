import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

export const PersonalIdentificationSection = memo(function PersonalIdentificationSection({
  form,
  onChange,
}: PersonalSectionProps) {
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
    <div className="pt-4 border-t border-slate-200 w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-[#253C7D] uppercase tracking-wider">
          Identification Info
        </h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title="Add Identification"
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-3">
            {form.identifications && form.identifications.length > 0 ? (
              form.identifications.map((idItem, idx) => (
                <HistoryEntry key={idx} title="Identification" index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label="Identification Type">
                    <select
                      value={idItem.identification_type}
                      onChange={(e) => {
                        const updated = [...(form.identifications || [])];
                        updated[idx] = { ...updated[idx], identification_type: e.target.value };
                        onChange("identifications", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-[#253C7D]"
                    >
                      <option value="National ID Card">National ID Card</option>
                      <option value="Passport">Passport</option>
                      <option value="Driver License">Driver License</option>
                      <option value="Work Permit">Work Permit</option>
                      <option value="NSSF Card">NSSF Card</option>
                    </select>
                  </HistoryField>
                  <HistoryField label="Identification Number">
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
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                  <HistoryField label="Expiration Date">
                    <DatePickerDMY
                      value={idItem.expiration_date}
                      onChange={(iso) => {
                        const updated = [...(form.identifications || [])];
                        updated[idx] = { ...updated[idx], expiration_date: iso };
                        onChange("identifications", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-xs text-center text-slate-400">
                  Empty Identifications
                </div>
            )}
          </div>
    </div>
  );
});
