import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { EditHiringFormData } from "./types";

interface OrgPlacementFieldsProps {
  formData: EditHiringFormData;
  onChange: (field: keyof EditHiringFormData, value: string) => void;
}

export const OrgPlacementFields: React.FC<OrgPlacementFieldsProps> = ({
  formData,
  onChange,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Code BU */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Code BU (Business Unit Code)")}</label>
        <input
          type="text"
          value={formData.code_bu}
          onChange={(e) => onChange("code_bu", e.target.value)}
          placeholder={$ui("e.g. BU-HQ, BU-HR, BU-OPS, BU-PINEX")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {/* BU Full Name */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("BU Full Name")}</label>
        <input
          type="text"
          value={formData.bu_full_name}
          onChange={(e) => onChange("bu_full_name", e.target.value)}
          placeholder={$ui("e.g. Corporate Headquarters, HR Division, Pinex Agro")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {/* Handle BU */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Handle BU (Operating Unit Handle)")}</label>
        <input
          type="text"
          value={formData.handle_bu}
          onChange={(e) => onChange("handle_bu", e.target.value)}
          placeholder={$ui("e.g. BU-HQ, BU-HR, BU-OPS")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {/* Division */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Division")}</label>
        <input
          type="text"
          list="division-options"
          value={formData.division}
          onChange={(e) => onChange("division", e.target.value)}
          placeholder={$ui("e.g. Technology & Operations, Human Resources")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
        <datalist id="division-options">
          <option value="Technology & Operations" />
          <option value="Human Resources" />
          <option value="Executive & Corporate" />
          <option value="Agricultural Operations" />
          <option value="Operations & Logistics" />
          <option value="Finance & Administration" />
          <option value="Sales & Marketing" />
        </datalist>
      </div>

      {/* Department */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Department")}</label>
        <input
          type="text"
          list="department-options"
          value={formData.department}
          onChange={(e) => onChange("department", e.target.value)}
          placeholder={$ui("e.g. Software Development, IT, HR, Production")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
        <datalist id="department-options">
          <option value="Software Development" />
          <option value="IT" />
          <option value="HR" />
          <option value="Production" />
          <option value="Green Zone" />
          <option value="Accounting & Finance" />
          <option value="Operations" />
          <option value="Administration" />
          <option value="Quality Assurance" />
        </datalist>
      </div>

      {/* Position */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Position / Job Title")}</label>
        <input
          type="text"
          value={formData.position}
          onChange={(e) => onChange("position", e.target.value)}
          placeholder={$ui("e.g. Senior Software Engineer")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {/* Site (Physical Workplace Station) */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Workplace Site")}</label>
        <input
          type="text"
          readOnly
          value={formData.site}
          placeholder={$ui("Auto-assigned from Part 2 above")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-muted border border-border text-xs font-bold text-foreground cursor-not-allowed select-none"
        />
      </div>

      {/* Working Location (City / Province) */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Working Location (City / Region)")}</label>
        <input
          type="text"
          value={formData.working_location}
          onChange={(e) => onChange("working_location", e.target.value)}
          placeholder={$ui("e.g. Phnom Penh, Siem Reap, Sihanoukville")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>
    </div>
  );
};
