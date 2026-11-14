import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useRef, useCallback } from "react";
import type { Candidate, Job, Interview, HiringRequest, HireTab } from "../types";
import {
  exportCandidatesPDF,
  exportCandidatesXLSX,
  exportCandidatesCSV,
  exportJobsPDF,
  exportJobsXLSX,
  exportJobsCSV,
  exportInterviewsPDF,
  exportInterviewsXLSX,
  exportInterviewsCSV,
  exportRequestsPDF,
  exportRequestsXLSX,
  exportRequestsCSV,
} from "../exportUtils";

interface HireExportMenuProps {
  activeTab: HireTab;
  candidates: Candidate[];
  jobs: Job[];
  interviews: Interview[];
  requests: HiringRequest[];
  disabled?: boolean;
}

type Format = "pdf" | "xlsx" | "csv";

export const HireExportMenu = memo(function HireExportMenu({
  activeTab,
  candidates,
  jobs,
  interviews,
  requests,
  disabled = false,
}: HireExportMenuProps) {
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
        if (activeTab === "jobs") {
          if (fmt === "pdf") exportJobsPDF(jobs);
          else if (fmt === "xlsx") await exportJobsXLSX(jobs);
          else if (fmt === "csv") exportJobsCSV(jobs);
        } else if (activeTab === "interviews") {
          if (fmt === "pdf") exportInterviewsPDF(interviews);
          else if (fmt === "xlsx") await exportInterviewsXLSX(interviews);
          else if (fmt === "csv") exportInterviewsCSV(interviews);
        } else if (activeTab === "requests") {
          if (fmt === "pdf") exportRequestsPDF(requests);
          else if (fmt === "xlsx") await exportRequestsXLSX(requests);
          else if (fmt === "csv") exportRequestsCSV(requests);
        } else {
          // Default candidates & pipeline
          if (fmt === "pdf") exportCandidatesPDF(candidates);
          else if (fmt === "xlsx") await exportCandidatesXLSX(candidates);
          else if (fmt === "csv") exportCandidatesCSV(candidates);
        }
      } finally {
        setTimeout(() => setExporting(null), 700);
      }
    },
    [activeTab, candidates, jobs, interviews, requests]
  );

  const getRecordCount = () => {
    switch (activeTab) {
      case "jobs":
        return `${jobs.length} jobs`;
      case "interviews":
        return `${interviews.length} interviews`;
      case "requests":
        return `${requests.length} requests`;
      default:
        return `${candidates.length} candidates`;
    }
  };

  const getTabLabel = () => {
    switch (activeTab) {
      case "jobs":
        return "Jobs";
      case "interviews":
        return "Interviews";
      case "requests":
        return "Requests";
      default:
        return "Candidates";
    }
  };

  const exportOptions = [
    {
      fmt: "pdf" as Format,
      label: `PDF ${getTabLabel()} Report`,
      ext: ".pdf",
      desc: "Print-ready summary with key metrics & table",
      icon: "ri-file-pdf-line",
      color: "text-rose-600 bg-rose-50 group-hover:bg-rose-100",
    },
    {
      fmt: "xlsx" as Format,
      label: `Excel ${getTabLabel()} Workbook`,
      ext: ".xlsx",
      desc: "Structured spreadsheet data workbook",
      icon: "ri-file-excel-2-line",
      color: "text-emerald-600 bg-emerald-50 group-hover:bg-emerald-100",
    },
    {
      fmt: "csv" as Format,
      label: `CSV ${getTabLabel()} Data`,
      ext: ".csv",
      desc: `Export current ${getTabLabel().toLowerCase()} records as comma-separated values`,
      icon: "ri-file-text-line",
      color: "text-blue-600 bg-blue-50 group-hover:bg-blue-100",
    },
  ];

  return (
    <div className="relative inline-block" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        className="inline-flex items-center justify-center gap-2 bg-white hover:bg-accent text-foreground border border-border px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-2xs disabled:opacity-50 cursor-pointer active:scale-98 whitespace-nowrap"
      >
        {exporting ? (
          <span className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        ) : (
          <i className="ri-download-2-line text-sm text-primary" />
        )}
        <span>{exporting ? $ui("Exporting...") : $ui("Export")}</span>
        <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-border rounded-2xl shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1.5 border-b border-border mb-1 flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider">
              {$ui(getTabLabel())}{$ui("Export")}</span>
            <span className="text-[10px] font-bold text-muted-foreground">
              {$ui(getRecordCount())}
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
