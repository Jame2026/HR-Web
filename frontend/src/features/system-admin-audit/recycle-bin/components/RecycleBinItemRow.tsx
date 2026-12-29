import { memo } from "react";
import { EllipsisVertical } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { formatDMY } from "@/features/employees-hr/employees/dateUtils";
import { useUiText } from "@/hooks/useUiText";
import { getModuleConfig } from "../recycleBinUtils";
import type { BinItem } from "../types";

interface RecycleBinItemRowProps {
  item: BinItem;
  isAdmin: boolean;
  working: boolean;
  deleting: boolean;
  canView: boolean;
  onView: (item: BinItem) => void;
  onRestore: (item: BinItem) => void;
  onConfirmDelete: (item: BinItem) => void;
}

export const RecycleBinItemRow = memo(function RecycleBinItemRow({
  item, isAdmin, working, deleting, canView, onView, onRestore, onConfirmDelete,
}: RecycleBinItemRowProps) {
  const $ui = useUiText();
  const cfg = getModuleConfig(item.table);
  const leave = item.table === "leave_requests" ? item.raw : null;
  const employee = leave?.employees;
  const name = [employee?.last_name, employee?.first_name].filter(Boolean).join(" ") || item.label;
  let detail = item.detail;
  if (leave?.start_date && leave.end_date && leave.days != null) {
    const start = formatDMY(leave.start_date);
    const end = formatDMY(leave.end_date);
    const range = start === end ? start : $ui("{{start}} to {{end}}", { start, end });
    const days = Number(leave.days);
    const duration = days === 1 ? $ui("{{days}} day", { days }) : $ui("{{days}} days", { days });
    detail = `${range} (${duration})`;
  }
  const type = leave?.leave_type ? $ui(leave.leave_type) : "";
  const description = [name, type, leave?.start_date ? formatDMY(leave.start_date) : detail].filter(Boolean).join(", ");
  const deleteLabel = $ui("Delete forever: {{record}}", { record: description });

  return (
    <li className="flex items-center gap-2 px-3 py-2 text-xs sm:gap-4 sm:px-5">
      <div className="grid min-w-0 flex-1 items-center gap-1 lg:grid-cols-[1fr_1.6fr_1fr] lg:gap-4">
        <button type="button" disabled={!canView} onClick={() => onView(item)} title={$ui("View details")}
          className="block max-w-full text-left text-sm font-semibold hover:text-[#2b52d1] hover:underline disabled:opacity-50">
          {$ui(name)}
        </button>
        <span className="text-muted-foreground">{[type, detail].filter(Boolean).join(" · ")}</span>
        <span className="text-muted-foreground">{$ui(cfg?.name || item.table)}</span>
      </div>
      <div className="flex h-[34px] w-20 shrink-0 items-center justify-end">
        {deleting ? (
          <span role="status" className="whitespace-nowrap text-muted-foreground">{$ui("Deleting...")}</span>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger disabled={working} aria-label={`${$ui("Actions")}: ${description}`}
              className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-slate-100 disabled:opacity-50">
              <EllipsisVertical aria-hidden size={18} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={working} onSelect={() => onRestore(item)}>
                {$ui("Restore")}
              </DropdownMenuItem>
              {isAdmin && (
                <DropdownMenuItem disabled={working} onSelect={() => onConfirmDelete(item)} aria-label={deleteLabel}
                  className="text-red-600 focus:bg-red-50 focus:text-red-700">
                  {$ui("Delete forever")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
});
