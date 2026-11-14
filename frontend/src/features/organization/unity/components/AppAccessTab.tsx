import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AppAccess } from "../types";
import { initials } from "../unityUtils";

interface AppAccessTabProps {
  appAccesses: AppAccess[];
  onOpenGrant: () => void;
  onRevoke: (accessId: number, empName: string) => void;
}

export const AppAccessTab = memo(function AppAccessTab({
  appAccesses,
  onOpenGrant,
  onRevoke,
}: AppAccessTabProps) {
  const $ui = useAppUiText();
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-[13px] font-semibold text-foreground">
          {appAccesses.length}{$ui("Users with Access")}</p>
        <button
          onClick={onOpenGrant}
          className="px-3 py-1.5 bg-primary text-primary-foreground text-[11px] font-semibold rounded-lg hover:bg-[#1F336A] transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1"
        >
          <i className="ri-user-add-line" />
          <span>{$ui("Grant Access")}</span>
        </button>
      </div>

      <div className="space-y-2">
        {appAccesses.map((access) => {
          const emp = access.employees;
          if (!emp) return null;
          const empName = `${emp.last_name} ${emp.first_name}`;

          return (
            <div
              key={access.id}
              className="flex items-center gap-3 p-3 rounded-xl border border-border hover:border-border transition-colors bg-white shadow-2xs"
            >
              {emp.avatar_url ? (
                <img
                  src={emp.avatar_url}
                  alt={empName}
                  className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-gray-100"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                  {initials(emp.first_name, emp.last_name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-foreground truncate">{empName}</p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {emp.role}{" "}{$ui("&middot;")}{" "}{emp.department}
                </p>
              </div>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                  access.access_level === "admin"
                    ? "bg-primary/10 text-primary"
                    : access.access_level === "viewer"
                    ? "bg-muted text-muted-foreground"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {access.access_level}
              </span>
              <button
                onClick={() => onRevoke(access.id, empName)}
                title={$ui("Revoke access")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
              >
                <i className="ri-user-unfollow-line text-sm" />
              </button>
            </div>
          );
        })}

        {appAccesses.length === 0 && (
          <div className="py-8 text-center">
            <i className="ri-user-line text-3xl text-gray-300 block mb-2" />
            <p className="text-[13px] text-muted-foreground">{$ui("No users have access yet")}</p>
          </div>
        )}
      </div>
    </div>
  );
});
