import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

export const PersonalEducationSection = memo(function PersonalEducationSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const handleAdd = () => {
    const current = form.education_history || [];
    onChange("education_history", [
      ...current,
      {
        institue: "",
        subject: "",
        degree: "Bachelor",
        start_date: "",
        end_date: "",
        remark: "",
      },
    ]);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.education_history || [])];
    updated.splice(idx, 1);
    onChange("education_history", updated);
  };

  return (
    <div className="pt-6 border-t border-border w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Education History Info")}</h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title={$ui("Add Education History")}
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-4">
            {form.education_history && form.education_history.length > 0 ? (
              form.education_history.map((edu, idx) => (
                <HistoryEntry key={idx} title={$ui("Education")} index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label={$ui("Institute")}>
                    <input
                      type="text"
                      value={edu.institue}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], institue: e.target.value };
                        onChange("education_history", updated);
                      }}
                      placeholder={$ui("Institute / University")}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Subject")}>
                    <input
                      type="text"
                      value={edu.subject}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], subject: e.target.value };
                        onChange("education_history", updated);
                      }}
                      placeholder={$ui("Subject / Major")}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Degree")}>
                    <select
                      value={edu.degree}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], degree: e.target.value };
                        onChange("education_history", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-semibold focus:outline-none focus:border-primary"
                    >
                      <option value="High School">{$ui("High School")}</option>
                      <option value="Associate">{$ui("Associate Degree")}</option>
                      <option value="Bachelor">{$ui("Bachelor Degree")}</option>
                      <option value="Master">{$ui("Master Degree")}</option>
                      <option value="Doctorate">{$ui("Doctorate (PhD)")}</option>
                      <option value="Certificate">{$ui("Certificate")}</option>
                      <option value="Other">{$ui("Other")}</option>
                    </select>
                  </HistoryField>
                  <HistoryField label={$ui("Start Date")}>
                    <DatePickerDMY
                      value={edu.start_date}
                      onChange={(iso) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], start_date: iso };
                        onChange("education_history", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("End Date")}>
                    <DatePickerDMY
                      value={edu.end_date}
                      onChange={(iso) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], end_date: iso };
                        onChange("education_history", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Remark")} wide>
                    <textarea rows={2}
                      value={edu.remark}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], remark: e.target.value };
                        onChange("education_history", updated);
                      }}
                      placeholder={$ui("Remark")}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-none border border-dashed border-border bg-muted px-5 py-6 text-sm text-muted-foreground"><span>{$ui("Empty Education Histories")}</span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                    title={$ui("Add Education History")}
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
