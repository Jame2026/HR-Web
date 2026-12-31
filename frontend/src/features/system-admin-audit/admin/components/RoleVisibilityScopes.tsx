import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { TriangleAlert } from "lucide-react";
import type { RoleFormState } from "../types";
import { CATEGORY_PRESETS } from "../constants";
import { VISIBILITY_SCOPES, scopeLevel, withScopeLevel, type ScopeLevel } from "../constants/visibilityScopes";
import { fieldClass, helperClass } from "./roleFormStyles";

interface Props {
  roleForm: RoleFormState;
  setRoleForm: React.Dispatch<React.SetStateAction<RoleFormState>>;
}

export const RoleVisibilityScopes = memo(function RoleVisibilityScopes({ roleForm, setRoleForm }: Props) {
  const $ui = useAppUiText();
  const defaults = CATEGORY_PRESETS[roleForm.category]?.scopes ?? {};

  return (
    <div className="space-y-2">
      <div className="text-[13px] font-semibold text-[#334155] dark:text-foreground">{$ui("Record visibility")}</div>
      <p className={helperClass}>{$ui("Choose whose records this role can see. A role tied to one business unit never sees beyond it.")}</p>

      <div className="divide-y divide-[#E2E8F0] rounded-[10px] border border-[#E2E8F0] bg-white dark:divide-border dark:border-border dark:bg-slate-900">
        {VISIBILITY_SCOPES.map(({ module, label }) => {
          const level = scopeLevel(roleForm, module);
          const id = `role-scope-${module}`;
          return (
            <div key={module} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <label htmlFor={id} className="!text-sm !font-semibold text-[#0F172A] dark:text-foreground">{$ui(label)}</label>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium">
                  {level !== scopeLevel(defaults, module) && (
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-amber-800">{$ui("Customized")}</span>
                  )}
                  {level === "all" && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <TriangleAlert className="h-3.5 w-3.5" />
                      {$ui("Sensitive permission")}
                    </span>
                  )}
                </span>
              </div>
              <select
                id={id}
                value={level}
                onChange={(e) => setRoleForm((prev) => withScopeLevel(prev, module, e.target.value as ScopeLevel))}
                className={`${fieldClass} !w-full cursor-pointer sm:!w-60`}
              >
                <option value="none">{$ui("None")}</option>
                <option value="own">{$ui("Own business unit")}</option>
                <option value="all">{$ui("All business units")}</option>
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
});
