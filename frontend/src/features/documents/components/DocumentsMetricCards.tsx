import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { StatusFilter } from "../types";

interface DocumentsMetricCardsProps {
  activeDocsCount: number;
  rootFoldersCount: number;
  subfoldersCount: number;
  templatesCount: number;
  totalDownloads: number;
  archivedCount: number;
  statusFilter: StatusFilter;
  filterTemplate: boolean | null;
  onFilterActive: () => void;
  onFilterTemplates: () => void;
  onFilterArchived: () => void;
}

export const DocumentsMetricCards = memo(function DocumentsMetricCards({
  activeDocsCount,
  rootFoldersCount,
  subfoldersCount,
  templatesCount,
  totalDownloads,
  archivedCount,
  statusFilter,
  filterTemplate,
  onFilterActive,
  onFilterTemplates,
  onFilterArchived,
}: DocumentsMetricCardsProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
      {/* Active Documents */}
      <div
        onClick={onFilterActive}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          statusFilter === "active" && filterTemplate === null
            ? "border-primary ring-2 ring-primary/10"
            : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-primary uppercase tracking-wider">{$ui("Active Files")}</span>
          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <i className="ri-file-text-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-primary mt-2">{activeDocsCount}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          {rootFoldersCount}{" "}{$ui("Folders ·")}{" "}{subfoldersCount}{$ui("Subfolders")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary" />
      </div>

      {/* Templates */}
      <div
        onClick={onFilterTemplates}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          filterTemplate === true ? "border-primary ring-2 ring-primary/10" : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-primary uppercase tracking-wider">{$ui("Templates")}</span>
          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <i className="ri-file-copy-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-primary mt-2">{templatesCount}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Ready for reuse")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary" />
      </div>

      {/* Total Downloads */}
      <div className="bg-white border border-border rounded-2xl p-4 shadow-2xs relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">{$ui("Downloads")}</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <i className="ri-download-cloud-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-emerald-700 mt-2">{$ui(totalDownloads.toLocaleString())}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Staff distributions")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
      </div>

      {/* Archived Records */}
      <div
        onClick={onFilterArchived}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          statusFilter === "archived" ? "border-slate-500 ring-2 ring-slate-500/10" : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-foreground uppercase tracking-wider">{$ui("Archived")}</span>
          <div className="w-7 h-7 rounded-lg bg-muted text-foreground flex items-center justify-center">
            <i className="ri-archive-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-foreground mt-2">{archivedCount}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Historical records")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-muted-foreground" />
      </div>
    </div>
  );
});
