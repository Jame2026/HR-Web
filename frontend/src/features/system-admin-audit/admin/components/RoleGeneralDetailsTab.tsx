import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { ChevronDown, Info, Layers, Shield } from "lucide-react";
import type { RoleFormState } from "../types";
import { BLANK_ROLE, COLORS, ROLE_CATEGORIES, CATEGORY_PRESETS } from "../constants";
import { ROLE_TEMPLATES, applyRoleTemplate } from "../constants/roleTemplates";
import { RoleBuScopeSelector } from "./RoleBuScopeSelector";
import { fieldClass, fieldIconClass, helperClass, labelClass, linkButtonClass } from "./roleFormStyles";

interface BranchOption {
  id: string;
  name: string;
  is_site?: boolean;
  branch_id?: string;
}

interface Props {
  roleForm: RoleFormState;
  setRoleForm: React.Dispatch<React.SetStateAction<RoleFormState>>;
  isDefaultRole: boolean;
  isNewRole: boolean;
  isSuperAdmin: boolean;
  pureBranches: BranchOption[];
  availableSites: BranchOption[];
  userBranchName?: string | null;
  showScope: boolean;
  showTitleError: boolean;
}

const selectClass = `${fieldClass} appearance-none pl-12 pr-10`;
const chevronClass = "pointer-events-none absolute right-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#64748B]";

export const RoleGeneralDetailsTab = memo(function RoleGeneralDetailsTab({
  roleForm,
  setRoleForm,
  isDefaultRole,
  isNewRole,
  isSuperAdmin,
  pureBranches,
  availableSites,
  userBranchName,
  showScope,
  showTitleError,
}: Props) {
  const $ui = useAppUiText();
  const currentCategory = ROLE_CATEGORIES.find((c) => c.key === roleForm.category) || ROLE_CATEGORIES[3];

  const handleCategorySelect = (categoryKey: string) => {
    const preset = CATEGORY_PRESETS[categoryKey];
    if (!preset) return;
    setRoleForm((prev) => ({
      ...prev,
      category: categoryKey,
      color: preset.color,
      is_admin: preset.is_admin,
      allowed_modules: [...preset.allowed_modules],
      description: prev.description ? prev.description : preset.description,
      ...preset.scopes,
    }));
  };

  const handleApplyCategoryDefaults = () => {
    const preset = CATEGORY_PRESETS[roleForm.category];
    if (!preset) return;
    setRoleForm((prev) => ({
      ...prev,
      color: preset.color,
      is_admin: preset.is_admin,
      allowed_modules: [...preset.allowed_modules],
      description: preset.description,
      ...preset.scopes,
    }));
  };

  const handleTemplateSelect = (templateName: string) => {
    const template = ROLE_TEMPLATES.find((t) => t.name === templateName);
    if (!template) return;
    setRoleForm((prev) => applyRoleTemplate(prev, template, BLANK_ROLE));
  };

  return (
    <div className="space-y-5">
      {isNewRole && (
        <div>
          <label htmlFor="role-template" className={labelClass}>{$ui("Template")}</label>
          <div className="relative">
            <Layers className={fieldIconClass} />
            <select id="role-template" defaultValue="" onChange={(e) => handleTemplateSelect(e.target.value)} className={selectClass}>
              <option value="" disabled>{$ui("Choose a template")}</option>
              {ROLE_TEMPLATES.map((template) => (
                <option key={template.name} value={template.name}>{$ui(template.name)}</option>
              ))}
            </select>
            <ChevronDown className={chevronClass} />
          </div>
          <p className={helperClass}>{$ui("Start from a template to prefill role details, permissions, and access.")}</p>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <label htmlFor="role-category" className={`${labelClass} !mb-0`}>{$ui("Base Role")}</label>
          <span className="group relative inline-flex">
            <button type="button" aria-describedby="role-category-tip" aria-label={$ui("About base role")} className="cursor-help rounded-full text-[#64748B] focus-visible:outline-2 focus-visible:outline-primary">
              <Info className="h-[18px] w-[18px]" />
            </button>
            <span
              id="role-category-tip"
              role="tooltip"
              className="pointer-events-none invisible absolute bottom-full left-0 z-10 mb-2 w-64 rounded-[10px] bg-[#0F172A] px-3 py-2 text-[13px] text-white shadow-lg group-focus-within:visible group-hover:visible"
            >
              {$ui("The base role sets the role's category and fills in its default permissions.")}
            </span>
          </span>
        </div>
        <div className="relative">
          <Shield className={fieldIconClass} />
          <select
            id="role-category"
            value={roleForm.category}
            disabled={isDefaultRole}
            onChange={(e) => handleCategorySelect(e.target.value)}
            className={selectClass}
          >
            {ROLE_CATEGORIES.map((cat) => (
              <option key={cat.key} value={cat.key}>{$ui(cat.name)}</option>
            ))}
          </select>
          <ChevronDown className={chevronClass} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={helperClass}>
            {$ui("Baseline:")} {$ui(currentCategory.name)} ({currentCategory.badge.replace(/[()]/g, "")})
          </p>
          {!isDefaultRole && (
            <button type="button" onClick={handleApplyCategoryDefaults} className={`mt-1.5 ${linkButtonClass}`}>{$ui("Reset Defaults")}</button>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="role-title" className={labelClass}>
          {$ui("Role Title")} <span className="text-[#DC2626]">*</span>
        </label>
        <input
          id="role-title"
          required
          aria-invalid={showTitleError}
          aria-describedby={showTitleError ? "role-title-error" : undefined}
          value={roleForm.name}
          onChange={(e) => setRoleForm((p) => ({ ...p, name: e.target.value }))}
          placeholder={$ui("e.g. Warehouse Supervisor, HR Executive")}
          className={`${fieldClass} ${showTitleError ? "!border-[#DC2626]" : ""}`}
        />
        {showTitleError && (
          <p id="role-title-error" role="alert" className="mt-1.5 text-[13px] text-[#DC2626]">{$ui("Role title is required.")}</p>
        )}
      </div>

      <div>
        <span id="role-color-label" className={labelClass}>{$ui("Role Color")}</span>
        <div role="group" aria-labelledby="role-color-label" className="flex flex-wrap gap-4 p-1.5">
          {COLORS.map((color, index) => {
            const selected = roleForm.color === color;
            return (
              <button
                key={color}
                type="button"
                aria-label={`${$ui("Role Color")} ${index + 1}`}
                aria-pressed={selected}
                onClick={() => setRoleForm((p) => ({ ...p, color }))}
                className="h-8 w-8 cursor-pointer rounded-full transition-all duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-[7px] focus-visible:outline-primary"
                style={{ backgroundColor: color, boxShadow: selected ? `0 0 0 3px #fff, 0 0 0 5px ${color}` : "none" }}
              />
            );
          })}
        </div>
      </div>

      {showScope && (
        <RoleBuScopeSelector
          isSuperAdmin={isSuperAdmin}
          pureBranches={pureBranches}
          availableSites={availableSites}
          userBranchName={userBranchName}
          roleForm={roleForm}
          setRoleForm={setRoleForm}
        />
      )}

      <div>
        <label htmlFor="role-description" className={labelClass}>{$ui("Description")}</label>
        <textarea
          id="role-description"
          value={roleForm.description}
          onChange={(e) => setRoleForm((p) => ({ ...p, description: e.target.value }))}
          placeholder={$ui("Brief description of responsibilities and scope...")}
          className={`${fieldClass} !h-auto min-h-[90px] resize-y py-2.5`}
        />
      </div>
    </div>
  );
});
