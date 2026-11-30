import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Employee } from "../../types";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";

interface EmployeeInfoCellProps {
  employee: Employee;
  fullName: string;
  employeeCode: string;
}

export const EmployeeInfoCell = memo(function EmployeeInfoCell({
  employee: e,
  fullName,
  employeeCode,
}: EmployeeInfoCellProps) {
  const tx = useUiText();
  const avatarUrl = useStorageImage(e.avatar_url);
  const initials = [e.first_name?.[0], e.last_name?.[0]].filter(Boolean).join("").toUpperCase() || "?";

  return (
    <td className="border-b border-border/70 py-4 px-3">
      <Link to={`/employees/${e.id}`} className="flex items-center gap-2.5 group">
        <div className="w-10 h-10 rounded-full overflow-hidden bg-muted text-foreground border border-border shrink-0 flex items-center justify-center font-bold text-[11px]">
          {e.avatar_url ? (
            <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <DefaultAvatarSvg />
          )}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-foreground group-hover:text-primary transition-colors truncate leading-snug text-[13px]">
            {fullName}
          </p>
          <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] text-foreground font-mono">
            <i className="ri-global-line text-[10px] text-muted-foreground" />
            <span>{employeeCode || "-"}</span>
          </span>
        </div>
      </Link>
    </td>
  );
});

interface DepartmentLocationCellProps {
  department: string;
  siteName: string;
}

export const DepartmentLocationCell = memo(function DepartmentLocationCell({
  department,
  siteName,
}: DepartmentLocationCellProps) {
  const tx = useUiText();
  return (
    <td className="border-b border-border/70 py-4 px-3">
      <p className="font-medium text-foreground text-xs truncate">
        {department || "-"}
      </p>
      {siteName ? (
        <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] text-foreground font-mono">
          <i className="ri-building-line text-[10px] text-muted-foreground" />
          <span>{siteName}</span>
        </span>
      ) : null}
    </td>
  );
});
