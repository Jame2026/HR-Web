import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";

export const PersonalEmergencySection = memo(function PersonalEmergencySection({
  form,
  onChange,
}: PersonalSectionProps) {
  const handleAdd = () => {
    const current = form.emergency_contacts || [];
    onChange("emergency_contacts", [
      ...current,
      { contact_person: "", relationship: "Father", phone_number: "" },
    ]);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.emergency_contacts || [])];
    updated.splice(idx, 1);
    onChange("emergency_contacts", updated);
  };

  return (
    <div className="pt-4 border-t border-slate-200 w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-[#253C7D] uppercase tracking-wider">
          Emergency Contacts
        </h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title="Add Emergency Contact"
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-3">
            {form.emergency_contacts && form.emergency_contacts.length > 0 ? (
              form.emergency_contacts.map((contact, idx) => (
                <HistoryEntry key={idx} title="Emergency contact" index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label="Contact Person">
                    <input
                      type="text"
                      value={contact.contact_person}
                      onChange={(e) => {
                        const updated = [...(form.emergency_contacts || [])];
                        updated[idx] = { ...updated[idx], contact_person: e.target.value };
                        onChange("emergency_contacts", updated);
                        if (idx === 0) {
                          onChange("emergency_contact_name", e.target.value);
                        }
                      }}
                      placeholder="Contact person name"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                  <HistoryField label="Relationship">
                    <select
                      value={contact.relationship}
                      onChange={(e) => {
                        const updated = [...(form.emergency_contacts || [])];
                        updated[idx] = { ...updated[idx], relationship: e.target.value };
                        onChange("emergency_contacts", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-[#253C7D]"
                    >
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Spouse">Spouse</option>
                      <option value="Sibling">Sibling</option>
                      <option value="Child">Child</option>
                      <option value="Friend">Friend</option>
                      <option value="Colleague">Colleague</option>
                      <option value="Relative">Relative</option>
                      <option value="Other">Other</option>
                    </select>
                  </HistoryField>
                  <HistoryField label="Phone Number">
                    <input
                      type="text"
                      value={contact.phone_number}
                      onChange={(e) => {
                        const updated = [...(form.emergency_contacts || [])];
                        updated[idx] = { ...updated[idx], phone_number: e.target.value };
                        onChange("emergency_contacts", updated);
                        if (idx === 0) {
                          onChange("emergency_phone_number", e.target.value);
                        }
                      }}
                      placeholder="e.g. 091 234 567"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="flex items-center justify-between gap-3 border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-xs text-slate-400"><span>
                  Empty Emergency Contacts
                </span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                    title="Add Emergency Contact"
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
