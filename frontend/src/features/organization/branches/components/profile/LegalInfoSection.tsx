import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import { FormRow } from "./FormRow";
import { CountryPhoneInput } from "./CountryPhoneInput";
import type { BranchFormState } from "../../types";
import { parseLegalAddress, formatLegalAddress } from "../../utils/legalAddressUtils";

interface LegalInfoSectionProps {
  form: BranchFormState;
  setForm: React.Dispatch<React.SetStateAction<BranchFormState>>;
}

export function LegalInfoSection({
  form,
  setForm,
}: LegalInfoSectionProps) {
  const $ui = useAppUiText();
  const [addrParts, setAddrParts] = useState(() => parseLegalAddress(form.legal_address));

  useEffect(() => {
    setAddrParts(parseLegalAddress(form.legal_address));
  }, [form.legal_address]);

  const handleAddrPartChange = (field: keyof typeof addrParts, val: string) => {
    const updated = { ...addrParts, [field]: val };
    setAddrParts(updated);
    setForm((prev) => ({
      ...prev,
      legal_address: formatLegalAddress(updated),
    }));
  };

  return (
    <div className="space-y-1 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider mb-3">{$ui("Legal Info")}</h3>

      {/* Tax Number */}
      <FormRow label={$ui("Tax Number")}>
        <input
          type="text"
          value={form.legal_tax_number}
          onChange={(e) => setForm((prev) => ({ ...prev, legal_tax_number: e.target.value }))}
          placeholder={$ui("Tax Number")}
          className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
        />
      </FormRow>

      {/* Legal Name */}
      <FormRow label={$ui("Legal Name")}>
        <input
          type="text"
          value={form.legal_name}
          onChange={(e) => setForm((prev) => ({ ...prev, legal_name: e.target.value }))}
          placeholder={$ui("Legal Name")}
          className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
        />
      </FormRow>

      {/* Business Activity */}
      <FormRow label={$ui("Business Activity")} alignTop>
        <textarea
          rows={4}
          value={form.legal_business_activity}
          onChange={(e) => setForm((prev) => ({ ...prev, legal_business_activity: e.target.value }))}
          placeholder={$ui("Business Activity")}
          className="w-full px-3 py-2 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3] resize-y"
        />
      </FormRow>

      {/* Address (Structured) */}
      <FormRow label={$ui("Address")} alignTop>
        <div className="space-y-2">
          {/* Row 1: No, Street, Group */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={addrParts.no}
              onChange={(e) => handleAddrPartChange("no", e.target.value)}
              placeholder={$ui("No")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
            />
            <input
              type="text"
              value={addrParts.street}
              onChange={(e) => handleAddrPartChange("street", e.target.value)}
              placeholder={$ui("Street")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
            />
            <input
              type="text"
              value={addrParts.group}
              onChange={(e) => handleAddrPartChange("group", e.target.value)}
              placeholder={$ui("Group")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
            />
          </div>

          {/* Row 2: Village, Sangkat */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={addrParts.village}
              onChange={(e) => handleAddrPartChange("village", e.target.value)}
              placeholder={$ui("Village")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
            />
            <input
              type="text"
              value={addrParts.sangkat}
              onChange={(e) => handleAddrPartChange("sangkat", e.target.value)}
              placeholder={$ui("Sangkat")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
            />
          </div>

          {/* Row 3: District, Municipality */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={addrParts.district}
              onChange={(e) => handleAddrPartChange("district", e.target.value)}
              placeholder={$ui("District")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
            />
            <input
              type="text"
              value={addrParts.municipality}
              onChange={(e) => handleAddrPartChange("municipality", e.target.value)}
              placeholder={$ui("Municipality")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
            />
          </div>
        </div>
      </FormRow>

      {/* Phone Number */}
      <FormRow label={$ui("Phone Number")}>
        <CountryPhoneInput
          value={form.legal_phone_number}
          onChange={(val) => setForm((prev) => ({ ...prev, legal_phone_number: val }))}
          placeholder="+855987654321"
        />
      </FormRow>

      {/* Email */}
      <FormRow label={$ui("Email")}>
        <input
          type="email"
          value={form.legal_email}
          onChange={(e) => setForm((prev) => ({ ...prev, legal_email: e.target.value }))}
          placeholder={$ui("Email")}
          className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
        />
      </FormRow>
    </div>
  );
}
