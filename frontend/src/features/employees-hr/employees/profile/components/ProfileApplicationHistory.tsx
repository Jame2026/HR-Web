import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import { formatDMY } from "@/features/employees-hr/employees/dateUtils";

interface ProfileApplicationHistoryProps {
  applications: any[];
}

export function ProfileApplicationHistory({ applications }: ProfileApplicationHistoryProps) {
  const $ui = useAppUiText();
  const [showHistory, setShowHistory] = useState(true);

  return (
    <div className="bg-white rounded-3xl border border-border p-6 shadow-2xs space-y-4">
      <div
        onClick={() => setShowHistory(!showHistory)}
        className="flex items-center justify-between cursor-pointer select-none"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <i className="ri-history-line text-[16px]"></i>
          </div>
          <div>
            <h4 className="text-[14px] font-bold text-foreground">{$ui("Application & Outcome History")}</h4>
            <p className="text-[12px] text-muted-foreground">
              {applications.length > 0
                ? $ui("{{value0}} recorded application{{value1}} across hiring pipelines", { value0: (applications.length), value1: (applications.length > 1 ? "s" : "") })
                : $ui("All historical job submissions linked to your candidate ID")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-primary bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100">
            {applications.length}{" "}{$ui("Record")}{applications.length !== 1 ? "s" : ""}
          </span>
          <i
            className={`ri-arrow-down-s-line text-lg text-muted-foreground transition-transform ${
              showHistory ? "rotate-180" : ""
            }`}
          ></i>
        </div>
      </div>

      {showHistory && (
        <div className="pt-3 space-y-3">
          {applications.length > 0 ? (
            applications.map((app) => (
              <div
                key={app.id}
                className="p-4 bg-muted hover:bg-accent border border-border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-foreground">
                      {app.job_posting?.title || $ui("Direct Candidate Submission")}
                    </span>
                    {app.job_posting?.department && (
                      <span className="text-[11px] font-semibold text-muted-foreground bg-white px-2 py-0.5 rounded-md border border-border">
                        {app.job_posting.department}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                    <span>{$ui("Applied:")}{" "}
                      <strong className="text-foreground">
                        {$ui(formatDMY(app.applied_at))}
                      </strong>
                    </span>
                    {app.source && (
                      <>
                        <span>{$ui("&middot;")}</span>
                        <span>{$ui("Via")}{" "}{app.source}</span>
                      </>
                    )}
                  </div>

                  {app.notes && (
                    <p className="text-[12px] text-foreground italic bg-white/70 p-2 rounded-xl border border-border mt-1">
                      "{app.notes}"
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                    {app.stage}
                  </span>
                  {app.outcome && (
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                        app.outcome === "hired"
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : app.outcome === "rejected"
                          ? "bg-rose-100 text-rose-800 border border-rose-200"
                          : "bg-slate-200 text-foreground border border-input"
                      }`}
                    >
                      {$ui(app.outcome.replace("_", " "))}
                    </span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="p-6 text-center bg-muted border border-dashed border-border rounded-2xl">
              <i className="ri-inbox-line text-2xl text-gray-300 mb-1 block"></i>
              <p className="text-[12px] font-medium text-muted-foreground">{$ui("No previous recruitment applications linked yet.")}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("When you apply or get considered for vacancies, records will automatically appear here.")}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
