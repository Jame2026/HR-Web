import { memo } from "react";
import type { RoleFormState } from "../types";
import type { SCOPE_OVERRIDES } from "../constants";

export interface ScopeGroupItem {
  group: "action" | "visibility";
  key: string;
  label: string;
  hint?: string;
}

export interface ScopeGroup {
  title: string;
  icon: string;
  items: (typeof SCOPE_OVERRIDES[number] | ScopeGroupItem)[];
}

interface RoleScopeGroupProps {
  group: ScopeGroup;
  roleForm: RoleFormState;
  onToggle: (key: string) => void;
}

export const RoleScopeGroup = memo(function RoleScopeGroup({
  group,
  roleForm,
  onToggle,
}: RoleScopeGroupProps) {
  if (group.items.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
        <i className={`${group.icon} text-xs text-[#253C7D] dark:text-sky-400`} />
        <span>{group.title}</span>
      </div>

      <div className="divide-y divide-gray-100 dark:divide-slate-800 border border-gray-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-800/40">
        {group.items.map((o) => {
          const checked = Boolean((roleForm as any)[o.key]);
          return (
            <label
              key={o.key}
              onClick={() => onToggle(o.key)}
              className="flex items-start gap-3 p-2.5 hover:bg-gray-50/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {}}
                className="mt-0.5 rounded border-gray-300 text-[#253C7D] focus:ring-0 cursor-pointer"
              />

              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold text-gray-800 dark:text-slate-200 block leading-snug">
                  {o.label}
                </span>
                {o.hint && (
                  <span className="text-[11px] text-gray-400 dark:text-slate-500 block leading-normal mt-0.5">
                    {o.hint}
                  </span>
                )}
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
});
