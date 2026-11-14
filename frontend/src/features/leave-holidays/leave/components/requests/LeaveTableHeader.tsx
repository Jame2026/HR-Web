import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface LeaveTableHeaderProps {
  allSelected: boolean;
  onSelectAll: (checked: boolean) => void;
}

export const LeaveTableHeader = memo(function LeaveTableHeader({
  allSelected,
  onSelectAll,
}: LeaveTableHeaderProps) {
  const $ui = useAppUiText();
  return (
    <thead>
      <tr className="border-b border-border bg-white text-[12px] font-semibold text-foreground select-none">
        <th className="w-10 px-4 py-3 text-center">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={(e) => onSelectAll(e.target.checked)}
            className="w-4 h-4 rounded border-input text-primary focus:ring-0 cursor-pointer"
          />
        </th>
        <th className="w-12 px-3 py-3 font-semibold text-foreground">{$ui("No.")}</th>
        <th className="px-4 py-3 font-semibold text-foreground">
          <div className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
            <span>{$ui("Leave Type")}</span>
            <i className="ri-arrow-up-down-line text-[11px] text-muted-foreground" />
          </div>
        </th>
        <th className="px-4 py-3 font-semibold text-foreground">
          <div className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
            <span>{$ui("Employee")}</span>
            <i className="ri-arrow-up-down-line text-[11px] text-muted-foreground" />
          </div>
        </th>
        <th className="px-4 py-3 font-semibold text-foreground">
          <div className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
            <span>{$ui("Leave Date")}</span>
            <i className="ri-arrow-up-down-line text-[11px] text-muted-foreground" />
          </div>
        </th>
        <th className="px-4 py-3 font-semibold text-foreground">
          <div className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
            <span>{$ui("Reason")}</span>
            <i className="ri-arrow-up-down-line text-[11px] text-muted-foreground" />
          </div>
        </th>
        <th className="px-4 py-3 font-semibold text-foreground">
          <div className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
            <span>{$ui("Remark")}</span>
            <i className="ri-arrow-up-down-line text-[11px] text-muted-foreground" />
          </div>
        </th>
        <th className="px-4 py-3 font-semibold text-foreground text-center">{$ui("Status")}</th>
        <th className="w-16 px-4 py-3 text-right"></th>
      </tr>
    </thead>
  );
});
