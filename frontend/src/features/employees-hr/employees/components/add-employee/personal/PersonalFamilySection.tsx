import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";
import type { EmployeeFamilyMemberItem } from "../../../types";
import { PersonalFamilyMemberRow } from "./PersonalFamilyMemberRow";

export const PersonalFamilySection = memo(function PersonalFamilySection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const handleAdd = () => {
    const current = form.family_members || [];
    onChange("family_members", [
      ...current,
      {
        name: "",
        relationship: "Child",
        date_of_birth: "",
        gender: "Male",
        nationality: "Khmer",
        tax_filing: false,
        phone_number: "",
        remark: "",
        attachment: "",
      },
    ]);
  };

  const handleUpdate = (idx: number, updatedItem: EmployeeFamilyMemberItem) => {
    const updated = [...(form.family_members || [])];
    updated[idx] = updatedItem;
    onChange("family_members", updated);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.family_members || [])];
    updated.splice(idx, 1);
    onChange("family_members", updated);
  };

  return (
    <div className="pt-6 border-t border-border w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Family Member Info")}</h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title={$ui("Add Family Member")}
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-4">
            {form.family_members && form.family_members.length > 0 ? (
              form.family_members.map((member, idx) => (
                <PersonalFamilyMemberRow
                  key={idx}
                  member={member}
                  idx={idx}
                  onUpdate={handleUpdate}
                  onRemove={handleRemove}
                />
              ))
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-none border border-dashed border-border bg-muted px-5 py-6 text-sm text-muted-foreground"><span>{$ui("Empty Family Members")}</span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                    title={$ui("Add Family Member")}
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
