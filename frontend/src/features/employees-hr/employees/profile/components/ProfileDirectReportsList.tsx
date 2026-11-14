import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { DirectReport } from "../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface ProfileDirectReportsListProps {
  directReports: DirectReport[];
  canViewEmployees: boolean;
}

export const ProfileDirectReportsList = memo(function ProfileDirectReportsList({
  directReports,
  canViewEmployees,
}: ProfileDirectReportsListProps) {
  const $ui = useAppUiText();
  if (directReports.length === 0) return null;

  return (
    <div>
      <label className="text-[12px] font-semibold text-foreground uppercase tracking-wider">{$ui("Direct Reports (")}{directReports.length})
      </label>
      <div className="mt-2 border border-border rounded-xl divide-y divide-gray-50 shadow-2xs">
        {directReports.map((r) => {
          const rInitials = `${r.last_name?.[0] || ""}${r.first_name?.[0] || ""}`.toUpperCase() || "?";
          const fullName = formatKhmerFullName(r);
          const content = (
            <div className="flex items-center gap-3 px-4 py-3">
              {r.avatar_url ? (
                <img
                  src={r.avatar_url}
                  alt={fullName}
                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary text-[11px] font-bold shrink-0">
                  {rInitials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-foreground truncate">
                  {fullName}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">{r.role}</p>
              </div>
            </div>
          );
          return canViewEmployees ? (
            <Link
              key={r.id}
              to={`/employees/${r.id}`}
              className="block hover:bg-accent transition-colors"
            >
              {content}
            </Link>
          ) : (
            <div key={r.id}>{content}</div>
          );
        })}
      </div>
    </div>
  );
});
