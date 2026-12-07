import { uiText as arrayUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Input } from "@/shared/components/ui/input";
import { memo, useRef, useEffect, useState, useCallback } from "react";
import type { SearchResult } from "./types";

interface GlobalSearchProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  searchResults: SearchResult[];
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  searchLoading: boolean;
  onSelectResult: (result: SearchResult) => void;
  onClear: () => void;
}

/**
 * Global search icon button that expands into a search popover.
 *
 * React.memo'd — re-renders only when search state changes, not on notification
 * badge updates, profile open/close, etc.
 *
 * TopBar focuses the labelled input for Cmd+K.
 */
const GlobalSearch = memo(function GlobalSearch({
  searchQuery,
  setSearchQuery,
  searchResults,
  searchOpen,
  setSearchOpen,
  searchLoading,
  onSelectResult,
  onClear,
}: GlobalSearchProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  // Focus the input when the search popover expands
  useEffect(() => {
    if (expanded) {
      // Small delay so the input is rendered before we focus
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [expanded]);

  const collapse = useCallback(() => {
    setExpanded(false);
    setSearchOpen(false);
    onClear();
  }, [setSearchOpen, onClear]);

  // Close popover when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        collapse();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [collapse]);

  // Close on Escape
  useEffect(() => {
    if (!expanded) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") collapse();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [expanded, collapse]);

  // Allow Cmd+K / Ctrl+K to open the search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setExpanded(true);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const CATEGORIES = ["Employee", "Candidate", "Module"] as const;

  return (
    <div className="relative" ref={containerRef}>
      {/* Search icon button — matches notification bell styling */}
      <button
        id="topbar-search-btn"
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card text-foreground transition-[background-color,transform] duration-200 hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
        aria-label={tx("Search employees, modules…")}
        aria-expanded={expanded}
      >
        <AppIcon aria-hidden="true" className="ri-search-line text-[22px]" />
      </button>

      {/* Expanded search popover */}
      {expanded && (
        <div
          data-motion="popover"
          className="fixed inset-x-4 top-[calc(3.5rem+0.25rem+env(safe-area-inset-top,0px))] md:absolute md:right-0 md:left-auto md:top-full md:mt-2 md:w-[420px] bg-popover text-popover-foreground rounded-xl border border-border z-50 shadow-xl overflow-hidden"
        >
          {/* Search input inside popover */}
          <div className="relative border-b border-border">
            <AppIcon className={`ri-search-line absolute left-4 top-1/2 -translate-y-1/2 text-lg ${
              searchQuery ? "text-primary" : "text-muted-foreground"
            } ${searchLoading ? "opacity-0" : ""} pointer-events-none`} />

            <Input
              ref={inputRef}
              id="topbar-search"
              type="search"
              aria-busy={searchLoading}
              aria-label={tx("Search employees, modules…")}
              placeholder={tx("Search now")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => { if (searchQuery.trim()) setSearchOpen(true); }}
              onKeyDown={(event) => { if (event.key === "Escape") collapse(); }}
              className="h-12 rounded-none rounded-t-xl border-0 bg-popover pl-11 pr-10 text-base shadow-none placeholder:text-muted-foreground/80 focus-visible:ring-0 focus-visible:border-0 [&::-webkit-search-cancel-button]:appearance-none"
            />

            {/* Clear button */}
            {searchQuery && (
              <button
                type="button"
                onClick={() => { onClear(); inputRef.current?.focus(); }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center cursor-pointer"
                aria-label={tx("Clear search")}
              >
                <AppIcon className="ri-close-line text-sm" />
              </button>
            )}

            {/* Loading spinner */}
            {searchLoading && (
              <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 border-2 border-primary/40 dark:border-sky-400/40 border-t-primary dark:border-t-sky-400 rounded-full animate-spin" />
            )}
          </div>

          {/* Results list */}
          {searchOpen && searchResults.length > 0 && (
            <div className="max-h-[min(340px,calc(100dvh-10rem))] overflow-y-auto">
              {CATEGORIES.map((category) => {
                const catResults = searchResults.filter((r) => r.category === category);
                if (catResults.length === 0) return null;
                return (
                  <div key={arrayUiText(category)}>
                    <div className="px-4 py-2 bg-muted border-b border-border">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {tx(category === 'Employee' ? 'Employees (search)' : category === 'Candidate' ? 'Candidates' : 'Modules')}
                      </span>
                    </div>
                    {catResults.map((result) => (
                      <button
                        type="button"
                        key={result.id}
                        onClick={() => { onSelectResult(result); collapse(); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-primary/5 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-lg bg-primary/10 dark:bg-sky-950/60 flex items-center justify-center shrink-0">
                          <AppIcon className={`${result.icon} text-primary dark:text-sky-400 text-sm`} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-foreground truncate">{result.category === 'Module' ? tx(result.label) : result.label}</p>
                          <p className="text-[11px] text-muted-foreground truncate">{result.category === 'Module' ? tx(result.sublabel) : result.sublabel}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })}
              <div className="px-4 py-2.5 border-t border-border bg-muted">
                <p className="text-[10px] text-muted-foreground">
                  {tx('{{count}} results for "{{query}}"', { count: searchResults.length, query: searchQuery })}
                </p>
              </div>
            </div>
          )}

          {/* No-results state */}
          {searchOpen && searchResults.length === 0 && searchQuery.trim().length >= 1 && !searchLoading && (
            <div className="p-5 text-center">
              <AppIcon className="ri-search-line text-2xl text-gray-300 dark:text-foreground mb-2 block" />
              <p className="text-[12px] text-muted-foreground">{tx('No results for "{{query}}"', { query: searchQuery })}</p>
            </div>
          )}

          {/* Empty state hint */}
          {!searchQuery && (
            <div className="p-5 text-center">
              <p className="text-[12px] text-muted-foreground">{tx("Search employees, modules…")}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default GlobalSearch;
