import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeIdentificationItem } from "../../../types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { formatDMY } from "../../../dateUtils";

interface Props {
  primaryId: EmployeeIdentificationItem;
  nationalIdNumber?: string | null;
  editing: boolean;
  onUpdate: (field: keyof EmployeeIdentificationItem, val: string) => void;
}

export const ProfilePrimaryIdCard = memo(function ProfilePrimaryIdCard({
  primaryId,
  nationalIdNumber,
  editing,
  onUpdate,
}: Props) {
  const $ui = useAppUiText();
  return (
    <div className="p-3.5 rounded-xl border border-border bg-muted">
      <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider block mb-1">
        {editing ? $ui("Primary Identification") : primaryId.identification_type || $ui("National ID")}
      </span>
      {editing ? (
        <div className="space-y-1.5">
          <select
            value={primaryId.identification_type || "National ID Card"}
            onChange={(e) => onUpdate("identification_type", e.target.value)}
            className="w-full px-2 py-1 rounded-lg border border-input text-xs font-medium focus:outline-none focus:border-primary bg-white"
          >
            <option value="National ID Card">{$ui("National ID Card")}</option>
            <option value="Passport">{$ui("Passport")}</option>
            <option value="Birth Certificate">{$ui("Birth Certificate")}</option>
            <option value="Driving License">{$ui("Driving License")}</option>
          </select>
          <input
            type="text"
            placeholder={$ui("ID Number")}
            value={primaryId.identification_number === "—" ? "" : primaryId.identification_number}
            onChange={(e) => onUpdate("identification_number", e.target.value)}
            className="w-full px-2 py-1 rounded-lg border border-input text-xs font-mono font-bold focus:outline-none focus:border-primary bg-white"
          />
          <DatePickerDMY
            value={primaryId.expiration_date === "—" ? "" : primaryId.expiration_date}
            onChange={(iso) => onUpdate("expiration_date", iso)}
            className="w-full px-2 py-1 rounded-lg border border-input text-[11px] font-mono focus:outline-none focus:border-primary bg-white"
          />
        </div>
      ) : (
        <>
          <p className="text-xs font-mono font-black text-foreground">
            {primaryId.identification_number || nationalIdNumber || "—"}
          </p>
          {primaryId.expiration_date && primaryId.expiration_date !== "—" && (
            <p className="text-[10px] text-muted-foreground mt-1">{$ui("Exp:")}{" "}{$ui(formatDMY(primaryId.expiration_date))}</p>
          )}
        </>
      )}
    </div>
  );
});
