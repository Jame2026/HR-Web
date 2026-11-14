import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useRef } from "react";
import { MODULES } from "../constants";
import { toYMD, todayYMD } from "@/lib/date";
import { getWeekRange, getMonthRange } from "../reportsUtils";
import { ExportMenu } from "./ExportMenu";
import ReportViewer from "./ReportViewer";
import type { ReportConfig, ReportRow } from "../types";

interface ReportPreviewHeaderProps {
  activeModule: string;
  config: ReportConfig;
  onDataReady: (rows: ReportRow[], cols: string[]) => void;
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
  isDateScoped: boolean;
  reportColumns: string[];
  reportData: ReportRow[];
}

export function ReportPreviewHeader(props: ReportPreviewHeaderProps) {
  const $ui = useAppUiText();
  const { activeModule, config, onDataReady, dateFrom, setDateFrom, dateTo, setDateTo, isDateScoped, reportColumns, reportData } = props;
  const activeModuleInfo = MODULES.find((m) => m.id === activeModule)!;
  const printRef = useRef<HTMLDivElement>(null);

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 flex items-center justify-center rounded-xl border ${activeModuleInfo.color}`}>
            <i className={`${activeModuleInfo.icon} text-lg`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-foreground">{$ui(activeModuleInfo.label)}</h2>
              {isDateScoped && (
                <span className="px-2 py-0.5 rounded-md bg-muted text-foreground text-[11px] font-semibold">
                  {dateFrom === todayYMD() && dateTo === todayYMD()
                    ? $ui("Per Day (Today)")
                    : dateFrom || dateTo
                      ? $ui("{{value0}} → {{value1}}", { value0: (dateFrom || "Start"), value1: (dateTo || "Today") })
                      : $ui("All Time")}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {isDateScoped ? (dateFrom || dateTo ? $ui("{{value0}} → {{value1}}", { value0: (dateFrom || "Start"), value1: (dateTo || "Today") }) : $ui("All time")) : $ui("Live snapshot")}
              {reportData.length > 0 && $ui("· {{value0}} records", { value0: (reportData.length) })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isDateScoped && (
            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border shadow-2xs">
              <button
                onClick={() => {
                  const t = todayYMD();
                  setDateFrom(t);
                  setDateTo(t);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  dateFrom === todayYMD() && dateTo === todayYMD()
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-foreground hover:text-foreground hover:bg-white/80"
                }`}
              >{$ui("Per Day")}</button>
              <button
                onClick={() => {
                  const w = getWeekRange();
                  setDateFrom(w.from);
                  setDateTo(w.to);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  dateFrom === getWeekRange().from && dateTo === getWeekRange().to
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-foreground hover:text-foreground hover:bg-white/80"
                }`}
              >{$ui("Per Week")}</button>
              <button
                onClick={() => {
                  const m = getMonthRange();
                  setDateFrom(m.from);
                  setDateTo(m.to);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  dateFrom === getMonthRange().from && dateTo === getMonthRange().to
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-foreground hover:text-foreground hover:bg-white/80"
                }`}
              >{$ui("Per Month")}</button>
              <button
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  !dateFrom && !dateTo
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-foreground hover:text-foreground hover:bg-white/80"
                }`}
              >{$ui("All Time")}</button>
            </div>
          )}

          <ExportMenu
            activeModule={activeModule}
            reportColumns={reportColumns}
            reportData={reportData}
            dateFrom={dateFrom}
            dateTo={dateTo}
            isDateScoped={isDateScoped}
          />
        </div>
      </div>

      <div ref={printRef}>
        <ReportViewer
          config={config}
          onDataReady={onDataReady}
        />
      </div>
    </div>
  );
}
