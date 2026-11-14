import { useUiText as useAppUiText } from "@/hooks/useUiText";
import "./historyEntry.css";
import { memo, useId } from "react";
import type { PersonalSectionProps } from "./types";

export const PersonalPermanentAddressSection = memo(function PersonalPermanentAddressSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const addressId = useId();
  const handleCurrentAddressChange = (val: string) => {
    onChange("current_address", val);
    if (form.same_as_present_address !== false) {
      onChange("permanent_address", val);
    }
  };

  const handleSameAsPresentToggle = (checked: boolean) => {
    onChange("same_as_present_address", checked);
    if (checked && form.current_address) {
      onChange("permanent_address", form.current_address);
    }
  };

  return (
    <div className="employee-history-entry pt-4 border-t border-border w-full space-y-3">
      {/* 1. Current / Present Address */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-none bg-primary text-primary-foreground flex items-center justify-center text-xs ">
            <i className="ri-map-pin-line text-xs" />
          </span>
          <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Current Address Info")}</h3>
        </div>

        <div>
          <label htmlFor={`${addressId}-current`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Current Address")}</label>
          <input
            id={`${addressId}-current`}
            type="text"
            value={form.current_address || ""}
            onChange={(e) => handleCurrentAddressChange(e.target.value)}
            placeholder={$ui("e.g. Street 271, Sangkat Boeng Tumpun, Phnom Penh")}
            className="w-full px-3.5 py-2.5 rounded-none bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all "
          />
        </div>
      </div>

      {/* 2. Permanent Address */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-none bg-primary text-primary-foreground flex items-center justify-center text-xs ">
            <i className="ri-map-pin-user-line text-xs" />
          </span>
          <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Permanent Address Info")}</h3>
        </div>

        <div>
          <label htmlFor={`${addressId}-permanent`} className="block text-xs font-extrabold text-foreground mb-1">{$ui("Permanent Address")}</label>
          <input
            id={`${addressId}-permanent`}
            type="text"
            value={form.permanent_address || ""}
            onChange={(e) => onChange("permanent_address", e.target.value)}
            placeholder={$ui("e.g. Street 271, Sangkat Boeng Tumpun, Phnom Penh")}
            className="w-full px-3.5 py-2.5 rounded-none bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all "
          />
        </div>

        {/* Same as Present Address Toggle */}
        <div className="pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-foreground bg-muted hover:bg-accent border border-border px-3 py-1.5 rounded-none cursor-pointer select-none transition-colors ">
            <input
              type="checkbox"
              checked={form.same_as_present_address !== false}
              onChange={(e) => handleSameAsPresentToggle(e.target.checked)}
              className="w-4 h-4 rounded text-primary focus:ring-primary border-input cursor-pointer"
            />
            <span>{$ui("Same as Current Address")}</span>
          </label>
        </div>
      </div>
    </div>
  );
});
