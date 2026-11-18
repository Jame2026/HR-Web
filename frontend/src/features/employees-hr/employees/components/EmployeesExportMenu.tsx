import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { memo, useState, useEffect, useRef, useCallback } from "react";
import type { Employee, AccountStatus } from "../types";
import { exportEmployeesPDF, exportEmployeesXLSX } from "../exportUtils";

interface EmployeesExportMenuProps {
  employees: Employee[];
  accountStatus?: Record<string, AccountStatus>;
  disabled?: boolean;
  showSalary?: boolean;
}

type Format = "pdf" | "xlsx";

export const EmployeesExportMenu = memo(function EmployeesExportMenu({
  employees,
  accountStatus = {},
  disabled = false,
  showSalary = false,
}: EmployeesExportMenuProps) {
  const tx = useUiText();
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
          exportEmployeesPDF(employees, accountStatus, { showSalary });
        } else if (fmt === "xlsx") {
          await exportEmployeesXLSX(employees, accountStatus, { showSalary });
        }
      } finally {
        setTimeout(() => setExporting(null), 700);
      }
    },
    [employees, accountStatus, showSalary]
  );

  return (
    <div className="relative inline-block" ref={menuRef}>
      <Button
        type="button"
        variant={open ? "secondary" : "outline"}
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled || employees.length === 0}
        className="gap-1.5"
      >
        {exporting ? (
          <span className="w-3 h-3 border-2 border-primary dark:border-blue-400 border-t-transparent rounded-full animate-spin" />
        ) : (
          <i className="ri-download-line text-xs text-primary dark:text-blue-400" />
        )}
        <span>{tx(exporting ? "Exporting..." : "Export")}</span>
        <i
          className={`ri-arrow-down-s-line text-xs text-muted-foreground transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </Button>

      {open && employees.length > 0 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-border rounded-md shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs"
        >
          <div className="px-3 py-1.5 border-b border-border flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            <span>{tx("Export As")}</span>
            <span className="font-normal font-mono text-[10px] text-muted-foreground">
              {employees.length} {tx("staff")}
            </span>
          </div>

          <div className="py-0.5">
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              className="w-full text-left px-3 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <i className="ri-file-pdf-2-line text-rose-500 text-sm" />
              <span className="flex-1">{tx("PDF Document")}</span>
              <span className="text-[10px] text-muted-foreground">.pdf</span>
            </button>

            <button
              type="button"
              onClick={() => handleExport("xlsx")}
              className="w-full text-left px-3 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <i className="ri-file-excel-2-line text-emerald-600 text-sm" />
              <span className="flex-1">{tx("Excel Spreadsheet")}</span>
              <span className="text-[10px] text-muted-foreground">.xlsx</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
