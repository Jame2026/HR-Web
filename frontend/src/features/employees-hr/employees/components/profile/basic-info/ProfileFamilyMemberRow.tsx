import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeFamilyMemberItem } from "../../../types";
import { formatDMY } from "../../../dateUtils";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface Props {
  fam: EmployeeFamilyMemberItem;
  idx: number;
  editing: boolean;
  onUpdate: (idx: number, field: keyof EmployeeFamilyMemberItem, val: any) => void;
  onRemove: (idx: number) => void;
}

export const ProfileFamilyMemberRow = memo(function ProfileFamilyMemberRow({
  fam,
  idx,
  editing,
  onUpdate,
  onRemove,
}: Props) {
  const $ui = useAppUiText();
  if (editing) {
    return (
      <tr className="hover:bg-accent transition-colors">
        <td className="py-2 px-2.5">
          <input
            type="text"
            value={fam.name}
            onChange={(e) => onUpdate(idx, "name", e.target.value)}
            placeholder={$ui("Full Name")}
            className="w-full px-2 py-1 rounded-lg border border-input text-xs font-bold focus:outline-none focus:border-primary bg-white"
          />
        </td>
        <td className="py-2 px-2.5">
          <select
            value={fam.relationship || "Child"}
            onChange={(e) => onUpdate(idx, "relationship", e.target.value)}
            className="w-full px-2 py-1 rounded-lg border border-input text-xs focus:outline-none focus:border-primary bg-white"
          >
            <option value="Father">{$ui("Father")}</option>
            <option value="Mother">{$ui("Mother")}</option>
            <option value="Spouse">{$ui("Spouse")}</option>
            <option value="Child">{$ui("Child")}</option>
            <option value="Son">{$ui("Son")}</option>
            <option value="Daughter">{$ui("Daughter")}</option>
            <option value="Brother">{$ui("Brother")}</option>
            <option value="Sister">{$ui("Sister")}</option>
            <option value="Other">{$ui("Other")}</option>
          </select>
        </td>
        <td className="py-2 px-2.5">
          <select
            value={fam.gender || "Male"}
            onChange={(e) => onUpdate(idx, "gender", e.target.value)}
            className="w-full px-2 py-1 rounded-lg border border-input text-xs focus:outline-none focus:border-primary bg-white"
          >
            <option value="Male">{$ui("Male")}</option>
            <option value="Female">{$ui("Female")}</option>
          </select>
        </td>
        <td className="py-2 px-2.5">
          <DatePickerDMY
            value={fam.date_of_birth || ""}
            onChange={(iso) => onUpdate(idx, "date_of_birth", iso)}
            className="w-full px-2 py-1 rounded-lg border border-input text-xs font-mono focus:outline-none focus:border-primary bg-white"
          />
        </td>
        <td className="py-2 px-2.5">
          <input
            type="text"
            value={fam.nationality || "Khmer"}
            onChange={(e) => onUpdate(idx, "nationality", e.target.value)}
            className="w-full px-2 py-1 rounded-lg border border-input text-xs focus:outline-none focus:border-primary bg-white"
          />
        </td>
        <td className="py-2 px-2.5 text-center">
          <select
            value={fam.tax_filing ? "true" : "false"}
            onChange={(e) => onUpdate(idx, "tax_filing", e.target.value === "true")}
            className="px-2 py-1 rounded-lg border border-input text-[11px] font-bold focus:outline-none focus:border-primary bg-white"
          >
            <option value="true">{$ui("Claimed")}</option>
            <option value="false">{$ui("No")}</option>
          </select>
        </td>
        <td className="py-2 px-2.5 text-center">
          <button
            type="button"
            onClick={() => onRemove(idx)}
            className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors inline-flex items-center justify-center cursor-pointer"
            title={$ui("Delete family member")}
          >
            <i className="ri-delete-bin-line text-sm" />
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="hover:bg-accent transition-colors">
      <td className="py-2.5 px-3 font-bold text-foreground">{fam.name}</td>
      <td className="py-2.5 px-3 text-foreground font-semibold">{fam.relationship}</td>
      <td className="py-2.5 px-3 text-foreground">{fam.gender}</td>
      <td className="py-2.5 px-3 text-foreground font-mono">{$ui(formatDMY(fam.date_of_birth))}</td>
      <td className="py-2.5 px-3 text-foreground">{fam.nationality || $ui("Khmer")}</td>
      <td className="py-2.5 px-3 text-center">
        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            fam.tax_filing
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-muted text-foreground border border-border"
          }`}
        >
          {fam.tax_filing ? $ui("Claimed") : $ui("No")}
        </span>
      </td>
    </tr>
  );
});
