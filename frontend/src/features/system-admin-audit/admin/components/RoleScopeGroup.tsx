import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { TriangleAlert } from "lucide-react";
import type { RoleFormState } from "../types";
import { CATEGORY_PRESETS, type SCOPE_OVERRIDES } from "../constants";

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

/** Permissions that expose other people's data or give a final sign-off. */
const SENSITIVE_PERMISSION = /_view_all_employees$|^candidate_approval_|^(leave_approve|hiring_requests_chairman_approve|employees_manage)$/;

export const RoleScopeGroup = memo(function RoleScopeGroup({
  group,
  roleForm,
  onToggle,
}: RoleScopeGroupProps) {
  const $ui = useAppUiText();
  if (group.items.length === 0) return null;
  const defaults = (CATEGORY_PRESETS[roleForm.category]?.scopes ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[#334155] dark:text-foreground">
        <i className={`${group.icon} text-lg text-primary`} />
        <span>{$ui(group.title)}</span>
      </div>

      <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-[10px] border border-[#E2E8F0] bg-white dark:divide-border dark:border-border dark:bg-slate-900">
        {group.items.map((o) => {
          const checked = Boolean((roleForm as any)[o.key]);
          const customized = checked !== Boolean(defaults[o.key]);
          return (
            <label key={o.key} className="flex cursor-pointer select-none items-start gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800">
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug text-[#0F172A] dark:text-foreground">
                  {$ui(o.label)}
                </span>
                {o.hint && (
                  <span className="mt-0.5 block text-[13px] leading-normal text-[#64748B] dark:text-muted-foreground">
                    {o.hint}
                  </span>
                )}
                <span className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium">
                  {customized && <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-amber-800">{$ui("Customized")}</span>}
                  {!customized && checked && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600">{$ui("Default")}</span>}
                  {checked && SENSITIVE_PERMISSION.test(o.key) && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <TriangleAlert className="h-3.5 w-3.5" />
                      {$ui("Sensitive permission")}
                    </span>
                  )}
                </span>
              </div>

              <input type="checkbox" role="switch" checked={checked} onChange={() => onToggle(o.key)} className="peer sr-only" />
              <span
                aria-hidden="true"
                className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${checked ? "bg-primary" : "bg-[#CBD5E1]"}`}
              >
                <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
});
