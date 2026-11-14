import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BasicInfoSectionProps } from "./types";
import type { EmployeeFamilyMemberItem } from "../../../types";
import { ProfileFamilyMemberRow } from "./ProfileFamilyMemberRow";

export const ProfileFamilySection = memo(function ProfileFamilySection({
  employee,
  form,
  setForm,
  editing,
}: BasicInfoSectionProps) {
  const $ui = useAppUiText();
  const familyMembers: EmployeeFamilyMemberItem[] =
    (editing ? form.family_members : employee.family_members) as EmployeeFamilyMemberItem[] ||
    (employee.family_members as EmployeeFamilyMemberItem[]) ||
    [];

  const handleAddFamilyMember = () => {
    const current = [...familyMembers];
    const updated = [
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
      },
    ];
    setForm((prev) => ({ ...prev, family_members: updated }));
  };

  const handleUpdateFamilyMember = (
    idx: number,
    field: keyof EmployeeFamilyMemberItem,
    val: any
  ) => {
    const updated = [...familyMembers];
    updated[idx] = { ...updated[idx], [field]: val };
    setForm((prev) => ({ ...prev, family_members: updated }));
  };

  const handleRemoveFamilyMember = (idx: number) => {
    const updated = familyMembers.filter((_, i) => i !== idx);
    setForm((prev) => ({ ...prev, family_members: updated }));
  };

  if (familyMembers.length === 0 && !editing) return null;

  return (
    <div className="bg-white rounded-2xl border border-border p-6 shadow-xs space-y-3">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h3 className="text-xs font-black text-foreground uppercase tracking-wide flex items-center gap-2">
          <i className="ri-parent-line text-primary" />
          <span>{$ui("Registered Family Members (")}{familyMembers.length})</span>
        </h3>
        <div className="flex items-center gap-2">
          {editing ? (
            <button
              type="button"
              onClick={handleAddFamilyMember}
              className="px-3 py-1.5 rounded-lg bg-blue-50 text-primary hover:bg-blue-100 border border-blue-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
            >
              <i className="ri-user-add-line" />
              <span>{$ui("+ Add Family Member")}</span>
            </button>
          ) : (
            <span className="text-[11px] text-muted-foreground font-medium">{$ui("Declared for tax filing and emergency dependency records")}</span>
          )}
        </div>
      </div>

      {familyMembers.length === 0 ? (
        <div className="py-6 text-center bg-muted rounded-xl border border-dashed border-border">
          <p className="text-xs text-muted-foreground font-medium mb-2">{$ui("No registered family members declared.")}</p>
          {editing && (
            <button
              type="button"
              onClick={handleAddFamilyMember}
              className="px-3 py-1 bg-white border border-input rounded-lg text-xs font-bold text-foreground hover:bg-accent cursor-pointer shadow-2xs"
            >{$ui("+ Add First Family Member")}</button>
          )}
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-x-auto shadow-2xs">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted border-b border-border text-foreground font-bold text-[11px]">
              <tr>
                <th className="py-2.5 px-3">{$ui("Member Name")}</th>
                <th className="py-2.5 px-3">{$ui("Relationship")}</th>
                <th className="py-2.5 px-3">{$ui("Gender")}</th>
                <th className="py-2.5 px-3">{$ui("Date of Birth")}</th>
                <th className="py-2.5 px-3">{$ui("Nationality")}</th>
                <th className="py-2.5 px-3 text-center">{$ui("Tax Filing")}</th>
                {editing && <th className="py-2.5 px-3 text-center w-12">{$ui("Action")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {familyMembers.map((fam, idx) => (
                <ProfileFamilyMemberRow
                  key={idx}
                  fam={fam}
                  idx={idx}
                  editing={editing}
                  onUpdate={handleUpdateFamilyMember}
                  onRemove={handleRemoveFamilyMember}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
});
