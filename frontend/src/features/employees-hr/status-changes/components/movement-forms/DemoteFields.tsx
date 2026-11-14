import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface Props {
  demoteRole: string;
  onDemoteRoleChange: (val: string) => void;
  demoteReason: string;
  onDemoteReasonChange: (val: string) => void;
}

export const DemoteFields: React.FC<Props> = ({
  demoteRole,
  onDemoteRoleChange,
  demoteReason,
  onDemoteReasonChange,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Reclassified Role")}<span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          required
          value={demoteRole}
          placeholder={$ui("e.g. Junior Operations Associate")}
          onChange={(e) => onDemoteRoleChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Reclassification Justification")}</label>
        <input
          type="text"
          value={demoteReason}
          placeholder={$ui("e.g. Team restructuring or mutual agreement")}
          onChange={(e) => onDemoteReasonChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        />
      </div>
    </div>
  );
};
