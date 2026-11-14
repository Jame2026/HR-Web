import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";

export const PersonalEmergencySection = memo(function PersonalEmergencySection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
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
    <div className="pt-4 border-t border-border w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Emergency Contacts")}</h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title={$ui("Add Emergency Contact")}
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-3">
            {form.emergency_contacts && form.emergency_contacts.length > 0 ? (
              form.emergency_contacts.map((contact, idx) => (
                <HistoryEntry key={idx} title={$ui("Emergency contact")} index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label={$ui("Contact Person")}>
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
                      placeholder={$ui("Contact person name")}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Relationship")}>
                    <select
                      value={contact.relationship}
                      onChange={(e) => {
                        const updated = [...(form.emergency_contacts || [])];
                        updated[idx] = { ...updated[idx], relationship: e.target.value };
                        onChange("emergency_contacts", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-semibold focus:outline-none focus:border-primary"
                    >
                      <option value="Father">{$ui("Father")}</option>
                      <option value="Mother">{$ui("Mother")}</option>
                      <option value="Spouse">{$ui("Spouse")}</option>
                      <option value="Sibling">{$ui("Sibling")}</option>
                      <option value="Child">{$ui("Child")}</option>
                      <option value="Friend">{$ui("Friend")}</option>
                      <option value="Colleague">{$ui("Colleague")}</option>
                      <option value="Relative">{$ui("Relative")}</option>
                      <option value="Other">{$ui("Other")}</option>
                    </select>
                  </HistoryField>
                  <HistoryField label={$ui("Phone Number")}>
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
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-mono font-bold focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="flex items-center justify-between gap-3 border border-dashed border-border bg-muted px-3 py-4 text-xs text-muted-foreground"><span>{$ui("Empty Emergency Contacts")}</span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                    title={$ui("Add Emergency Contact")}
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
