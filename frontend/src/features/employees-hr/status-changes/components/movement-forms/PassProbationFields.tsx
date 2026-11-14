import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface Props {
  rating: string;
  onRatingChange: (val: string) => void;
  confirmedRole: string;
  onConfirmedRoleChange: (val: string) => void;
  defaultRole?: string | null;
}

export const PassProbationFields: React.FC<Props> = ({
  rating,
  onRatingChange,
  confirmedRole,
  onConfirmedRoleChange,
  defaultRole,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Performance Appraisal Score / Rating")}</label>
        <select
          value={rating}
          onChange={(e) => onRatingChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        >
          <option value="Outstanding (5.0/5)">{$ui("Outstanding (5.0/5)")}</option>
          <option value="Exceeds Expectations (4.8/5)">{$ui("Exceeds Expectations (4.8/5)")}</option>
          <option value="Meets Expectations (4.0/5)">{$ui("Meets Expectations (4.0/5)")}</option>
          <option value="Satisfactory (3.5/5)">{$ui("Satisfactory (3.5/5)")}</option>
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Confirmed Regular Position")}</label>
        <input
          type="text"
          value={confirmedRole}
          placeholder={defaultRole || $ui("e.g. Senior Software Engineer")}
          onChange={(e) => onConfirmedRoleChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        />
      </div>
    </div>
  );
};
