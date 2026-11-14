import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useRef, useCallback } from "react";
import type { LeaveRequest } from "../types";
import { exportLeavePDF, exportLeaveXLSX, exportLeaveCSV } from "../exportUtils";

interface LeaveExportMenuProps {
  filteredRequests: LeaveRequest[];
  selectedRequests?: LeaveRequest[];
  disabled?: boolean;
  onToast?: (toast: { type: "success" | "info" | "error"; message: string }) => void;
  size?: "default" | "compact";
  className?: string;
}

type Format = "pdf" | "xlsx" | "csv";

export const LeaveExportMenu = memo(function LeaveExportMenu({
  filteredRequests,
  selectedRequests,
  disabled = false,
  onToast,
  size = "default",
  className = "",
}: LeaveExportMenuProps) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<Format | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const targets = (selectedRequests && selectedRequests.length > 0) ? selectedRequests : filteredRequests;
  const isSelectedMode = Boolean(selectedRequests && selectedRequests.length > 0);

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
      if (targets.length === 0) {
        if (onToast) {
          onToast({ type: "info", message: "No leave records available to export" });
        }
        return;
      }

      setExporting(fmt);
      setOpen(false);
      try {
        let success = false;
        if (fmt === "pdf") {
          success = exportLeavePDF(targets);
        } else if (fmt === "xlsx") {
          success = await exportLeaveXLSX(targets);
        } else if (fmt === "csv") {
          success = exportLeaveCSV(targets);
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

  const exportOptions = [
    {
      fmt: "pdf" as Format,
      label: "PDF Document",
      ext: ".pdf",
      desc: "Print-ready workforce report & audit summary",
      icon: "ri-file-pdf-2-line",
      color: "text-rose-600 bg-rose-50 group-hover:bg-rose-100",
    },
    {
      fmt: "xlsx" as Format,
      label: "Excel Spreadsheet",
      ext: ".xlsx",
      desc: "Detailed leave workbook with employee & unit info",
      icon: "ri-file-excel-2-line",
      color: "text-emerald-600 bg-emerald-50 group-hover:bg-emerald-100",
    },
    {
      fmt: "csv" as Format,
      label: "CSV File",
      ext: ".csv",
      desc: "Raw comma-separated data for systems import",
      icon: "ri-file-text-line",
      color: "text-sky-600 bg-sky-50 group-hover:bg-sky-100",
    },
  ];

  const buttonClass =
    size === "compact"
      ? `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          open
            ? "border-primary text-primary bg-primary/5"
            : "border-border hover:border-input text-foreground bg-white hover:bg-accent"
        }`
      : `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all shadow-2xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          open
            ? "border-primary text-primary bg-primary/5"
            : "border-border hover:border-input text-foreground bg-white hover:bg-accent"
        }`;

  return (
    <div className={`relative inline-block ${className}`} ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled || targets.length === 0}
        className={buttonClass}
        title={$ui("Export {{value0}} leave records", { value0: (targets.length) })}
      >
        {exporting ? (
          <span className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        ) : (
          <i className="ri-download-2-line text-sm text-primary" />
        )}
        <span>
          {exporting
            ? $ui("Exporting...")
            : isSelectedMode
            ? $ui("Export ({{value0}})", { value0: (selectedRequests?.length) })
            : $ui("Export")}
        </span>
        <i
          className={`ri-arrow-down-s-line text-xs text-muted-foreground transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && targets.length > 0 && (
        <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-64 max-w-[calc(100vw-2rem)] bg-white border border-border rounded-2xl shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1.5 border-b border-border mb-1 flex items-center justify-between">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Export As")}</span>
            <span className="text-[10px] font-semibold text-muted-foreground font-mono">
              {targets.length} {isSelectedMode ? $ui("selected") : $ui("records")}
            </span>
          </div>

          <div className="space-y-0.5">
            {exportOptions.map((opt) => (
              <button
                key={opt.fmt}
                type="button"
                onClick={() => handleExport(opt.fmt)}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-accent transition-colors text-left cursor-pointer group"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 transition-colors ${opt.color}`}
                >
                  <i className={opt.icon} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
                      {$ui(opt.label)}
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground ml-1">
                      {opt.ext}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground font-medium truncate mt-0.5">
                    {opt.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

