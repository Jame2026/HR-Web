import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { WorkLocation } from "../types";

interface AttendanceWorkSitePillsProps {
  todayByWorkSite: (WorkLocation & {
    present: number;
    workingNowHere: number;
    total: number;
    scopeCount: number;
    isMain?: boolean;
  })[];
  filterWorkLocation: string;
  setFilterWorkLocation: (id: string) => void;
}

export const AttendanceWorkSitePills = memo(function AttendanceWorkSitePills({
  todayByWorkSite,
  filterWorkLocation,
  setFilterWorkLocation,
}: AttendanceWorkSitePillsProps) {
  const $ui = useAppUiText();
  if (todayByWorkSite.length === 0) return null;

  const totalAllScope = todayByWorkSite.reduce((sum, s) => sum + (s.scopeCount ?? s.total ?? 0), 0);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1 mr-1">
        <i className="ri-building-2-line" />{$ui("Locations:")}</span>
      <button
        type="button"
        onClick={() => setFilterWorkLocation("all")}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[12px] font-bold transition-all cursor-pointer ${
          filterWorkLocation === "all"
            ? "bg-primary border-primary text-primary-foreground shadow-xs"
            : "bg-white border-border text-foreground hover:border-input hover:bg-accent"
        }`}
      >
        <span>{$ui("All Locations")}</span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
          filterWorkLocation === "all" ? "bg-white/20 text-white" : "bg-muted text-foreground"
        }`}>
          {totalAllScope}
        </span>
      </button>

      {todayByWorkSite.map((site) => {
        const isSelected = filterWorkLocation === site.id;
        const isMain = Boolean(site.isMain || site.id === "main");
        const count = site.scopeCount ?? site.total ?? 0;

        return (
          <button
            key={site.id}
            type="button"
            onClick={() => setFilterWorkLocation(isSelected ? "all" : site.id)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[12px] font-bold transition-all cursor-pointer ${
              isSelected
                ? "bg-primary border-primary text-primary-foreground shadow-xs"
                : "bg-white border-border text-foreground hover:border-input hover:bg-accent"
            }`}
          >
            <i className={`${isMain ? "ri-building-line" : "ri-map-pin-range-line"} text-xs ${isSelected ? "text-white" : isMain ? "text-primary" : "text-amber-600"}`} />
            <span className="truncate max-w-[200px]">{site.name}</span>
            {isMain && (
              <span className={`text-[9px] px-1.5 py-0.5 rounded font-extrabold ${isSelected ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`}>{$ui("Main")}</span>
            )}
            {!isMain && (
              <span className={`text-[9px] px-1.5 py-0.5 rounded font-extrabold ${isSelected ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"}`}>{$ui("Site")}</span>
            )}
            <span
              className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                isSelected
                  ? "bg-white/20 text-white"
                  : count > 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {count}
            </span>
            {site.workingNowHere > 0 && (
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1 ${
                  isSelected
                    ? "bg-emerald-400/30 text-emerald-200"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                }`}
                title={$ui("{{value0}} employee(s) working right now", { value0: (site.workingNowHere) })}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {site.workingNowHere}{$ui("live")}</span>
            )}
          </button>
        );
      })}
    </div>
  );
});
