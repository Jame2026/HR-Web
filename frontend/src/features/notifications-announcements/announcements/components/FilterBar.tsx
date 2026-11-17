import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { Button } from "@/shared/components/ui/button";
import type { Announcement, AnnouncementTabKey, ViewMode } from "../types";
import { CATEGORY_CONFIG } from "../constants";
import { AnnouncementExportMenu } from "./AnnouncementExportMenu";

interface FilterBarProps {
  announcements: Announcement[];
  mainTab: AnnouncementTabKey;
  setMainTab: (tab: AnnouncementTabKey) => void;
  urgentCount: number;
  pinnedCount: number;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filterCat: string;
  setFilterCat: (cat: string) => void;
  filterPriority: string;
  setFilterPriority: (priority: string) => void;
  filterAudience: string;
  setFilterAudience: (audience: string) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  onFilterChange: () => void;
}

export const FilterBar = memo(function FilterBar({
  announcements,
  mainTab,
  setMainTab,
  urgentCount,
  pinnedCount,
  searchTerm,
  setSearchTerm,
  filterCat,
  setFilterCat,
  filterPriority,
  setFilterPriority,
  filterAudience,
  setFilterAudience,
  viewMode,
  setViewMode,
  onFilterChange,
}: FilterBarProps) {
  const $ui = useAppUiText();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const tabs = [
    { id: "all" as const, label: "All Announcements", count: announcements.length },
    { id: "urgent" as const, label: "Urgent & High", count: urgentCount },
    { id: "pinned" as const, label: "Pinned", count: pinnedCount },
    { id: "policies" as const, label: "Policies & Compliance", count: announcements.filter((a) => a.category === "policy" || a.category === "compliance").length },
    { id: "management" as const, label: "Management Only", count: announcements.filter((a) => a.visible_to === "management").length },
  ];
  const activeFilterCount = [
    mainTab !== "all",
    filterCat !== "all",
    filterPriority !== "all",
    filterAudience !== "all",
  ].filter(Boolean).length;

  const clearFilters = () => {
    setMainTab("all");
    setFilterCat("all");
    setFilterPriority("all");
    setFilterAudience("all");
    onFilterChange();
  };

  return (
    <section className="mb-5 overflow-hidden rounded-xl border border-border bg-card shadow-sm" aria-label={$ui("Announcement filters")}>
      <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-md">
          <i aria-hidden="true" className="ri-search-line pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => { setSearchTerm(event.target.value); onFilterChange(); }}
            aria-label={$ui("Search announcements")}
            placeholder={$ui("Search announcements...")}
            className="h-11 w-full rounded-lg border border-input bg-background pl-11 pr-10 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => { setSearchTerm(""); onFilterChange(); }}
              aria-label={$ui("Clear search")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <i aria-hidden="true" className="ri-close-circle-fill size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AnnouncementExportMenu announcements={announcements} />
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="announcement-advanced-filters"
            className="rounded-lg px-4"
          >
            <i aria-hidden="true" className="ri-filter-3-line size-5" />
            {$ui("Filter")}
            {activeFilterCount > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {filtersOpen && (
        <div id="announcement-advanced-filters" className="space-y-4 border-t border-border bg-muted/20 p-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label={$ui("Announcement type")}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => { setMainTab(tab.id); onFilterChange(); }}
                aria-pressed={mainTab === tab.id}
                className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  mainTab === tab.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {$ui(tab.label)}
                <span className={mainTab === tab.id ? "text-primary-foreground/80" : "text-muted-foreground"}>{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select aria-label={$ui("Filter by category")} value={filterCat} onChange={(event) => { setFilterCat(event.target.value); onFilterChange(); }} className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
              <option value="all">{$ui("All Categories")}</option>
              {Object.entries(CATEGORY_CONFIG).map(([key, config]) => <option key={key} value={key}>{$ui(config.label)}</option>)}
            </select>
            <select aria-label={$ui("Filter by priority")} value={filterPriority} onChange={(event) => { setFilterPriority(event.target.value); onFilterChange(); }} className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
              <option value="all">{$ui("All Priorities")}</option>
              <option value="urgent">{$ui("Urgent Only")}</option>
              <option value="high">{$ui("High Priority")}</option>
              <option value="normal">{$ui("Normal")}</option>
            </select>
            <select aria-label={$ui("Filter by audience")} value={filterAudience} onChange={(event) => { setFilterAudience(event.target.value); onFilterChange(); }} className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
              <option value="all">{$ui("All Audiences")}</option>
              <option value="hq">{$ui("HQ Staff")}</option>
              <option value="management">{$ui("Management")}</option>
            </select>
            {activeFilterCount > 0 && <Button type="button" variant="ghost" onClick={clearFilters}>{$ui("Clear Filters")}</Button>}

            <div className="ml-auto flex items-center rounded-md border border-border bg-card p-1" role="group" aria-label={$ui("Announcement layout")}>
              <button type="button" onClick={() => setViewMode("table")} aria-pressed={viewMode === "table"} title={$ui("Table View")} className={`flex size-8 items-center justify-center rounded ${viewMode === "table" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                <i aria-hidden="true" className="ri-table-line size-4" />
              </button>
              <button type="button" onClick={() => setViewMode("cards")} aria-pressed={viewMode === "cards"} title={$ui("Cards Grid")} className={`flex size-8 items-center justify-center rounded ${viewMode === "cards" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                <i aria-hidden="true" className="ri-layout-grid-line size-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
});
