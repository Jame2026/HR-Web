import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { FormRow } from "../profile/FormRow";
import { CountryPhoneInput } from "../profile/CountryPhoneInput";
import type { WorkSiteFormState } from "../../types";

interface Props {
  form: WorkSiteFormState;
  setForm: React.Dispatch<React.SetStateAction<WorkSiteFormState>>;
  isReadOnly?: boolean;
}

export function SiteContactFields({ form, setForm, isReadOnly = false }: Props) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-1 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider mb-3">{$ui("Contact Info")}</h3>

      <FormRow label={$ui("Phone Number")}>
        {isReadOnly ? (
          <input
            type="text"
            readOnly
            disabled
            value={form.phone_number || "—"}
            className="w-full px-3 py-1.5 bg-muted border border-input rounded text-xs text-foreground"
          />
        ) : (
          <CountryPhoneInput
            value={form.phone_number}
            onChange={(val) => setForm((prev) => ({ ...prev, phone_number: val }))}
            placeholder="+855987654321"
          />
        )}
      </FormRow>

      <FormRow label={$ui("Email")}>
        <input
          type="email"
          disabled={isReadOnly}
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
          placeholder={$ui("Email")}
          className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
        />
      </FormRow>

      <FormRow label={$ui("Website")}>
        <input
          type="text"
          disabled={isReadOnly}
          value={form.website}
          onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
          placeholder={$ui("Website")}
          className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3] disabled:bg-muted"
        />
      </FormRow>
    </div>
  );
}
