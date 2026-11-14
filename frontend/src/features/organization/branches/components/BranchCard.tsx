import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Branch } from "../types";
import { statusColors } from "../constants";

interface BranchCardProps {
  branch: Branch;
  isSelected: boolean;
  isAdmin: boolean;
  onSelect: (branch: Branch) => void;
  onDelete: (branch: Branch) => void;
}

export const BranchCard = memo(function BranchCard({
  branch,
  isSelected,
  isAdmin,
  onSelect,
  onDelete,
}: BranchCardProps) {
  const $ui = useAppUiText();
  return (
    <div
      className={`bg-white border rounded-2xl shadow-2xs hover:shadow-xs p-5 transition-all cursor-pointer hover:border-primary/30 ${
        isSelected ? "border-primary ring-2 ring-primary/10" : "border-border"
      }`}
      onClick={() => onSelect(branch)}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white border border-border p-1 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
            {branch.logo_url ? (
              <img src={branch.logo_url} alt={branch.name} className="max-h-full max-w-full object-contain" />
            ) : (
              <div className="w-full h-full rounded-lg bg-primary/10 flex items-center justify-center">
                <i className="ri-building-2-line text-primary text-lg" />
              </div>
            )}
          </div>
          <div>
            <p className="text-[14px] font-semibold text-foreground leading-tight">{branch.name}</p>
            {branch.company_name && branch.company_name !== branch.name && (
              <p className="text-[11px] font-medium text-muted-foreground truncate max-w-[190px]">{branch.company_name}</p>
            )}
            <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
              <i className="ri-map-pin-line text-[10px]" />
              <span className="truncate max-w-[190px]">{branch.location}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${
              statusColors[branch.status] || "bg-muted text-muted-foreground"
            }`}
          >
            {branch.status}
          </span>
          {isAdmin && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(branch);
              }}
              className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors cursor-pointer"
              title={$ui("Delete BU")}
            >
              <i className="ri-delete-bin-line text-xs" />
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-gray-50 pt-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] text-muted-foreground flex items-center gap-1.5">
            <i className="ri-user-star-line" />{$ui("Manager")}</span>
          <span className="text-[12px] font-medium text-foreground">{branch.manager_name}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[12px] text-muted-foreground flex items-center gap-1.5">
            <i className="ri-team-line" />{$ui("Employees")}</span>
          <span className="text-[13px] font-bold text-primary">{branch.employee_count}</span>
        </div>
        {branch.industry && (
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-muted-foreground flex items-center gap-1.5">
              <i className="ri-briefcase-line" />{$ui("Industry")}</span>
            <span className="text-[12px] font-medium text-foreground truncate max-w-[170px]">
              {branch.industry}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-[12px] text-muted-foreground flex items-center gap-1.5">
            <i className="ri-calendar-line" />{$ui("Since")}</span>
          <span className="text-[12px] text-foreground">
            {$ui(new Date(branch.created_at).toLocaleDateString(getUiLocale("en-US"), { month: "short", year: "numeric" }))}
          </span>
        </div>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onSelect(branch);
        }}
        className="mt-4 w-full py-2 border border-border text-foreground text-[12px] font-medium rounded-lg hover:bg-primary hover:text-white hover:border-primary transition-all cursor-pointer"
      >{$ui("View Details")}<i className="ri-arrow-right-line ml-1" />
      </button>
    </div>
  );
});
