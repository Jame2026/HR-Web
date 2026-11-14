import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { RecruitmentActionRole } from "../../types";
import { ROLE_INFO } from "../../hooks/useRecruitmentActions";

const ROLES_LIST: RecruitmentActionRole[] = [
  "hiring_manager",
  "manager",
  "hr_manager",
  "hr_director",
  "ceo_director",
  "chairwoman",
];

interface RecruitmentActionsHeaderProps {
  selectedRole: RecruitmentActionRole;
  onSelectRole: (role: RecruitmentActionRole) => void;
  defaultRole: RecruitmentActionRole | null;
  totalCount: number;
}

export const RecruitmentActionsHeader = memo(function RecruitmentActionsHeader({
  selectedRole,
  onSelectRole,
  defaultRole,
  totalCount,
}: RecruitmentActionsHeaderProps) {
  const $ui = useAppUiText();
  const roleInfo = ROLE_INFO[selectedRole];

  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs space-y-3">
      {/* Top Header Row: Role Switcher & Active Role Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {ROLES_LIST.map((r) => {
            const info = ROLE_INFO[r];
            const isSelected = selectedRole === r;
            const isDefault = defaultRole === r;

            return (
              <button
                key={r}
                type="button"
                onClick={() => onSelectRole(r)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted hover:bg-accent text-foreground border-border"
                }`}
              >
                <i className={`${info.icon} text-xs`} />
                <span>{$ui(info.label)}</span>
                {isDefault && (
                  <span
                    className={`text-[9px] font-black px-1.5 py-0.2 rounded-md ${
                      isSelected ? "bg-white/20 text-white" : "bg-blue-100 text-primary"
                    }`}
                  >{$ui("You")}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-muted text-foreground border border-border">
            {totalCount}{$ui("Pending Actions")}</span>
        </div>
      </div>

      {/* Role Scope Context Hint */}
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground bg-muted px-3 py-2 rounded-xl border border-border">
        <div className="flex items-center gap-2 min-w-0">
          <i className={`${roleInfo.icon} text-sm text-primary shrink-0`} />
          <span className="truncate">
            <strong className="text-foreground font-bold">{$ui(roleInfo.label)}:</strong> {roleInfo.description}
          </span>
        </div>
        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-white border border-border text-foreground shrink-0">
          {roleInfo.scopeBadge}
        </span>
      </div>
    </div>
  );
});
