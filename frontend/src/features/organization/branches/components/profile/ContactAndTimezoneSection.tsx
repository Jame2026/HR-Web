import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { FormRow } from "./FormRow";
import { CountryPhoneInput } from "./CountryPhoneInput";
import type { BranchFormState } from "../../types";

interface ContactAndTimezoneSectionProps {
  form: BranchFormState;
  setForm: React.Dispatch<React.SetStateAction<BranchFormState>>;
}

export function ContactAndTimezoneSection({
  form,
  setForm,
}: ContactAndTimezoneSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4 pt-4 border-t border-border">
      {/* CONTACT INFO */}
      <div className="space-y-1">
        <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider mb-3">{$ui("Contact Info")}</h3>

        {/* Phone Number */}
        <FormRow label={$ui("Phone Number")}>
          <CountryPhoneInput
            value={form.phone_number}
            onChange={(val) => setForm((prev) => ({ ...prev, phone_number: val }))}
            placeholder="+855987654321"
          />
        </FormRow>

        {/* Email */}
        <FormRow label={$ui("Email")}>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            placeholder={$ui("Email")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
          />
        </FormRow>

        {/* Website */}
        <FormRow label={$ui("Website")}>
          <input
            type="text"
            value={form.website}
            onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
            placeholder={$ui("Website")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
          />
        </FormRow>
      </div>
    </div>
  );
}
