import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { TriangleAlert } from "lucide-react";
import type { RoleFormState } from "../types";
import { ALL_MODULES, MODULE_GROUPS } from "../constants";
import { linkButtonClass } from "./roleFormStyles";

const SENSITIVE_MODULES = new Set(["payroll", "payroll-approval", "finance", "settings", "audit-log"]);

interface RoleModulesSectionProps {
  roleForm: RoleFormState;
  setRoleForm: React.Dispatch<React.SetStateAction<RoleFormState>>;
}

export const RoleModulesSection = memo(function RoleModulesSection({
  roleForm,
  setRoleForm,
}: RoleModulesSectionProps) {
  const $ui = useAppUiText();
  const toggleModule = (key: string) => {
    setRoleForm((prev) => ({
      ...prev,
      allowed_modules: prev.allowed_modules.includes(key)
        ? prev.allowed_modules.filter((m) => m !== key)
        : [...prev.allowed_modules, key],
    }));
  };

  const toggleAllInGroup = (group: string) => {
    const groupKeys = ALL_MODULES.filter((m) => m.group === group).map((m) => m.key) as string[];
    const allSelected = groupKeys.every((k) => roleForm.allowed_modules.includes(k));
    if (allSelected) {
      setRoleForm((p) => ({ ...p, allowed_modules: p.allowed_modules.filter((m) => !groupKeys.includes(m)) }));
    } else {
      const merged = Array.from(new Set([...roleForm.allowed_modules, ...groupKeys]));
      setRoleForm((p) => ({ ...p, allowed_modules: merged }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2 dark:border-border">
        <span className="text-base font-semibold text-[#0F172A] dark:text-foreground">{$ui("Module Access Permissions (")}{roleForm.allowed_modules.length}/{ALL_MODULES.length})
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRoleForm((p) => ({ ...p, allowed_modules: ALL_MODULES.map((m) => m.key) }))}
            className={linkButtonClass}
          >{$ui("Select All")}</button>
          <button
            type="button"
            onClick={() => setRoleForm((p) => ({ ...p, allowed_modules: [] }))}
            className={linkButtonClass}
          >{$ui("Clear")}</button>
        </div>
      </div>

      <div className="space-y-5">
        {MODULE_GROUPS.map((group) => {
          const groupModules = ALL_MODULES.filter((m) => m.group === group);
          const allSelected = groupModules.every((m) => roleForm.allowed_modules.includes(m.key));
          return (
            <div key={group} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#334155] dark:text-foreground">
                  {group}
                </span>
                <button
                  type="button"
                  onClick={() => toggleAllInGroup(group)}
                  className={linkButtonClass}
                >
                  {allSelected ? $ui("Deselect group") : $ui("Select group")}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {groupModules.map((mod) => {
                  const selected = roleForm.allowed_modules.includes(mod.key);
                  return (
                    <label
                      key={mod.key}
                      className={`flex min-h-11 items-center gap-2.5 rounded-[10px] border px-3 py-2 text-sm font-medium transition-colors cursor-pointer select-none ${
                        selected
                          ? "bg-primary/5 border-primary/50 text-[#0F172A] dark:bg-primary/15 dark:text-foreground"
                          : "bg-white border-[#E2E8F0] text-[#334155] hover:border-[#CBD5E1] dark:border-border dark:bg-slate-900 dark:text-foreground"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleModule(mod.key)}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded accent-primary"
                      />
                      <i className={`${mod.icon} text-lg text-[#64748B] shrink-0`} />
                      <span className="truncate">{$ui(mod.label)}</span>
                      {SENSITIVE_MODULES.has(mod.key) && (
                        <TriangleAlert className="ml-auto h-4 w-4 shrink-0 text-amber-600" aria-label={$ui("Sensitive")} />
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
