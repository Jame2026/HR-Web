import React, { useState, useRef, useEffect } from "react";

interface DeviceIdentitiesFilterBarProps {
  searchInput: string;
  setSearchInput: (val: string) => void;
  statusFilter: "all" | "Approved" | "Pending" | "Rejected";
  setStatusFilter: (val: "all" | "Approved" | "Pending" | "Rejected") => void;
  siteFilter: string;
  setSiteFilter: (val: string) => void;
  uniqueSites: string[];
}

export function DeviceIdentitiesFilterBar({
  searchInput,
  setSearchInput,
  statusFilter,
  setStatusFilter,
  siteFilter,
  setSiteFilter,
  uniqueSites,
}: DeviceIdentitiesFilterBarProps) {
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setIsStatusMenuOpen(false);
      }
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setIsFilterMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
      <div className="flex items-center max-w-xs w-full">
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search..."
          className="flex-1 px-3 py-1.5 text-xs text-gray-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-l focus:outline-none focus:border-[#2196F3] dark:focus:border-[#2196F3] placeholder:text-gray-400"
        />
        <button
          type="button"
          className="px-3.5 py-1.5 bg-[#1976D2] hover:bg-[#1565C0] text-white flex items-center justify-center rounded-r transition-colors cursor-pointer"
          title="Search"
        >
          <i className="ri-search-line text-xs font-bold" />
        </button>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto">
        {/* Status Dropdown */}
        <div className="relative" ref={statusMenuRef}>
          <button
            type="button"
            onClick={() => setIsStatusMenuOpen((prev) => !prev)}
            className={`px-3.5 py-1 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer select-none ${
              statusFilter !== "all"
                ? "border-[#1976D2] bg-[#1976D2]/10 text-[#1976D2] font-semibold"
                : "border-sky-400/80 text-sky-600 hover:bg-sky-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900"
            }`}
          >
            <span>{statusFilter === "all" ? "Status" : statusFilter}</span>
            <i className="ri-arrow-down-s-line text-xs text-sky-600" />
          </button>

          {isStatusMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-36 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs">
              {(["all", "Approved", "Pending", "Rejected"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => { setStatusFilter(st); setIsStatusMenuOpen(false); }}
                  className={`w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer ${
                    statusFilter === st ? "font-semibold text-[#1976D2]" : "text-gray-700 dark:text-slate-300"
                  }`}
                >
                  <span>{st === "all" ? "All Statuses" : st}</span>
                  {statusFilter === st && <i className="ri-check-line text-[#1976D2]" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Filter Dropdown */}
        <div className="relative" ref={filterMenuRef}>
          <button
            type="button"
            onClick={() => setIsFilterMenuOpen((prev) => !prev)}
            className={`px-3.5 py-1 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer select-none ${
              siteFilter !== "all"
                ? "border-[#1976D2] bg-[#1976D2]/10 text-[#1976D2] font-semibold"
                : "border-sky-400/80 text-sky-600 hover:bg-sky-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900"
            }`}
          >
            <span>{siteFilter === "all" ? "Filter" : `Site: ${siteFilter}`}</span>
            <i className="ri-arrow-down-s-line text-xs text-sky-600" />
          </button>

          {isFilterMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-44 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs">
              <div className="px-3 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Filter by Site
              </div>
              <button
                type="button"
                onClick={() => { setSiteFilter("all"); setIsFilterMenuOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer ${
                  siteFilter === "all" ? "font-semibold text-[#1976D2]" : "text-gray-700 dark:text-slate-300"
                }`}
              >
                <span>All Sites</span>
                {siteFilter === "all" && <i className="ri-check-line text-[#1976D2]" />}
              </button>
              {uniqueSites.map((site) => (
                <button
                  key={site}
                  type="button"
                  onClick={() => { setSiteFilter(site); setIsFilterMenuOpen(false); }}
                  className={`w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer ${
                    siteFilter === site ? "font-semibold text-[#1976D2]" : "text-gray-700 dark:text-slate-300"
                  }`}
                >
                  <span>{site}</span>
                  {siteFilter === site && <i className="ri-check-line text-[#1976D2]" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

