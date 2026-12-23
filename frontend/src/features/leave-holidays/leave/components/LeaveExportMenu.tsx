import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback } from "react";
import type { LeaveRequest } from "../types";
import { exportLeavePDF, exportLeaveXLSX } from "../exportUtils";
import { fetchLeaveExportApprovals } from "../services/leaveRequestService";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/shared/components/ui/dropdown-menu";

interface LeaveExportMenuProps {
  filteredRequests: LeaveRequest[];
  selectedRequests?: LeaveRequest[];
  disabled?: boolean;
  onToast?: (toast: { type: "success" | "info" | "error"; message: string }) => void;
}

type Format = "pdf" | "xlsx";

export const LeaveExportMenu = memo(function LeaveExportMenu({
  filteredRequests,
  selectedRequests,
  disabled = false,
  onToast,
}: LeaveExportMenuProps) {
  const $ui = useAppUiText();
  const [exporting, setExporting] = useState<Format | null>(null);

  const targets = (selectedRequests && selectedRequests.length > 0) ? selectedRequests : filteredRequests;
  const isSelectedMode = Boolean(selectedRequests && selectedRequests.length > 0);

  const handleExport = useCallback(
    async (fmt: Format) => {
      if (targets.length === 0) {
        if (onToast) {
          onToast({ type: "info", message: "No leave records available to export" });
        }
        return;
      }

      setExporting(fmt);
      try {
        let success = false;
        if (fmt === "pdf") {
          success = exportLeavePDF(targets);
        } else if (fmt === "xlsx") {
          const approvals = await fetchLeaveExportApprovals(targets.map((r) => r.id)).catch(() => ({}));
          success = await exportLeaveXLSX(targets, undefined, approvals);
        }

        if (onToast) {
          onToast(
            success
              ? {
                  type: "success",
                  message: `Exported ${targets.length} leave record${targets.length === 1 ? "" : "s"} to ${fmt.toUpperCase()}`,
                }
              : { type: "info", message: "No requests to export with current filters" }
          );
        }
      } finally {
        setTimeout(() => setExporting(null), 600);
      }
    },
    [targets, onToast]
  );

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-haspopup="menu"
          disabled={disabled || targets.length === 0}
          className="group h-11 w-11 justify-center gap-1.5 rounded-lg px-0 sm:h-10 sm:w-auto sm:px-3"
          title={$ui("Export {{value0}} leave records", { value0: (targets.length) })}
          aria-label={$ui("Export")}
        >
          {exporting ? (
            <span className="size-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          ) : (
            <i className="ri-download-line text-xs text-primary dark:text-blue-400" />
          )}
          <span className="hidden sm:inline">
            {exporting
              ? $ui("Exporting...")
              : isSelectedMode
              ? $ui("Export ({{value0}})", { value0: (selectedRequests?.length) })
              : $ui("Export")}
          </span>
          <i className="ri-arrow-down-s-line hidden text-xs text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180 sm:inline" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-48 rounded-[8px] border-border bg-white py-1 text-xs shadow-lg"
      >
        <DropdownMenuLabel className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span>{$ui("Export As")}</span>
          <span className="font-mono text-[10px] font-normal text-muted-foreground">
            {targets.length} {isSelectedMode ? $ui("selected") : $ui("records")}
          </span>
        </DropdownMenuLabel>

        <div className="py-0.5">
          <DropdownMenuItem
            onSelect={() => handleExport("pdf")}
            className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            <i className="ri-file-pdf-2-line text-sm text-rose-500" />
            <span className="flex-1">{$ui("PDF Document")}</span>
            <span className="text-[10px] text-muted-foreground">.pdf</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={() => handleExport("xlsx")}
            className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            <i className="ri-file-excel-2-line text-sm text-emerald-600" />
            <span className="flex-1">{$ui("Excel Spreadsheet")}</span>
            <span className="text-[10px] text-muted-foreground">.xlsx</span>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
