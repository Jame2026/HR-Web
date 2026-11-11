import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

export const PersonalEducationSection = memo(function PersonalEducationSection({
  form,
  onChange,
}: PersonalSectionProps) {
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
    <div className="pt-6 border-t border-slate-200 w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-[#253C7D] uppercase tracking-wider">
          Education History Info
        </h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title="Add Education History"
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-4">
            {form.education_history && form.education_history.length > 0 ? (
              form.education_history.map((edu, idx) => (
                <HistoryEntry key={idx} title="Education" index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label="Institute">
                    <input
                      type="text"
                      value={edu.institue}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], institue: e.target.value };
                        onChange("education_history", updated);
                      }}
                      placeholder="Institute / University"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                  <HistoryField label="Subject">
                    <input
                      type="text"
                      value={edu.subject}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], subject: e.target.value };
                        onChange("education_history", updated);
                      }}
                      placeholder="Subject / Major"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                  <HistoryField label="Degree">
                    <select
                      value={edu.degree}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], degree: e.target.value };
                        onChange("education_history", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-[#253C7D]"
                    >
                      <option value="High School">High School</option>
                      <option value="Associate">Associate Degree</option>
                      <option value="Bachelor">Bachelor Degree</option>
                      <option value="Master">Master Degree</option>
                      <option value="Doctorate">Doctorate (PhD)</option>
                      <option value="Certificate">Certificate</option>
                      <option value="Other">Other</option>
                    </select>
                  </HistoryField>
                  <HistoryField label="Start Date">
                    <DatePickerDMY
                      value={edu.start_date}
                      onChange={(iso) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], start_date: iso };
                        onChange("education_history", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                  <HistoryField label="End Date">
                    <DatePickerDMY
                      value={edu.end_date}
                      onChange={(iso) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], end_date: iso };
                        onChange("education_history", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                  <HistoryField label="Remark" wide>
                    <textarea rows={2}
                      value={edu.remark}
                      onChange={(e) => {
                        const updated = [...(form.education_history || [])];
                        updated[idx] = { ...updated[idx], remark: e.target.value };
                        onChange("education_history", updated);
                      }}
                      placeholder="Remark"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-none border border-dashed border-slate-200 bg-slate-50 px-5 py-6 text-sm text-slate-400"><span>
                  Empty Education Histories
                </span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                    title="Add Education History"
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
