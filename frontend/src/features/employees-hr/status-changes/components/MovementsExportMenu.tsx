import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useRef, useCallback } from "react";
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
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<Format | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExport = useCallback(
    async (fmt: Format) => {
      setExporting(fmt);
      setOpen(false);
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
    <div className="relative inline-block" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          open
            ? "border-primary dark:border-blue-400 text-primary dark:text-blue-300 bg-primary/5 dark:bg-slate-800"
            : "border-input text-foreground bg-white hover:bg-accent"
        }`}
      >
        <i className="ri-download-2-line text-xs text-primary dark:text-blue-400" />
        <span>{exporting ? $ui("Exporting {{value0}}...", { value0: (exporting.toUpperCase()) }) : $ui("Export")}</span>
        <i
          className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-border rounded-lg shadow-lg z-50 py-1 text-xs animate-in fade-in zoom-in-95 duration-100">
          <button
            type="button"
            onClick={() => handleExport("xlsx")}
            className="w-full text-left px-3 py-2 text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
          >
            <i className="ri-file-excel-2-line text-emerald-600 text-sm" />
            <div className="flex flex-col">
              <span className="font-medium">{$ui("Excel (.xlsx)")}</span>
              <span className="text-[10px] text-muted-foreground">{$ui("Current table format")}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleExport("pdf")}
            className="w-full text-left px-3 py-2 text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer border-t border-border"
          >
            <i className="ri-file-pdf-2-line text-rose-600 text-sm" />
            <div className="flex flex-col">
              <span className="font-medium">{$ui("PDF Document")}</span>
              <span className="text-[10px] text-muted-foreground">{$ui("Print-ready document")}</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
});
