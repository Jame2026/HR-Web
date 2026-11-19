import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/shared/components/ui/dropdown-menu";
import { memo, useState, useCallback } from "react";
import type { EmployeeMovement } from "../types";
import { exportMovementsPDF, exportMovementsXLSX } from "../exports";

interface MovementsExportMenuProps {
  movements: EmployeeMovement[];
  disabled?: boolean;
}

type Format = "pdf" | "xlsx";

export const MovementsExportMenu = memo(function MovementsExportMenu({
  movements,
  disabled = false,
}: MovementsExportMenuProps) {
  const $ui = useAppUiText();
  const [exporting, setExporting] = useState<Format | null>(null);

  const handleExport = useCallback(
    async (fmt: Format) => {
      setExporting(fmt);
      try {
        if (fmt === "pdf") {
          exportMovementsPDF(movements);
        } else if (fmt === "xlsx") {
          await exportMovementsXLSX(movements);
        }
      } finally {
        setTimeout(() => setExporting(null), 700);
      }
    },
    [movements]
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-haspopup="menu"
          disabled={disabled}
          className="group gap-1.5"
        >
          <i className="ri-download-2-line text-xs text-primary dark:text-blue-400" />
          <span>{exporting ? $ui("Exporting {{value0}}...", { value0: (exporting.toUpperCase()) }) : $ui("Export")}</span>
          <i className="ri-arrow-down-s-line text-xs transition-transform duration-150 group-data-[state=open]:rotate-180" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={4}
        className="w-44 rounded-lg border-border bg-white py-1 text-xs shadow-lg"
      >
        <DropdownMenuItem
          onSelect={() => handleExport("xlsx")}
          className="w-full text-left px-3 py-2 text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
        >
          <i className="ri-file-excel-2-line text-emerald-600 text-sm" />
          <div className="flex flex-col">
            <span className="font-medium">{$ui("Excel (.xlsx)")}</span>
            <span className="text-[10px] text-muted-foreground">{$ui("Current table format")}</span>
          </div>
        </DropdownMenuItem>

        <DropdownMenuItem
          onSelect={() => handleExport("pdf")}
          className="w-full text-left px-3 py-2 text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer border-t border-border"
        >
          <i className="ri-file-pdf-2-line text-rose-600 text-sm" />
          <div className="flex flex-col">
            <span className="font-medium">{$ui("PDF Document")}</span>
            <span className="text-[10px] text-muted-foreground">{$ui("Print-ready document")}</span>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
