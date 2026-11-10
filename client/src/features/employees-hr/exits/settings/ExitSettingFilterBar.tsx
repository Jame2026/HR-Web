import { memo, useState, useRef, useEffect } from "react";

interface ExitSettingFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: "all" | "active" | "inactive";
  onStatusChange: (status: "all" | "active" | "inactive") => void;
}

export const ExitSettingFilterBar = memo(function ExitSettingFilterBar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
}: ExitSettingFilterBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const statusLabel =
    statusFilter === "all" ? "Status" : statusFilter === "active" ? "Active" : "Inactive";

  return (
    <div className="flex items-center justify-between gap-4 mb-4">
      {/* Search Input with attached Search Button */}
      <div className="flex items-center w-full max-w-xs">
        <input
          type="text"
          placeholder="Search..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full h-8 pl-3 pr-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-l focus:border-sky-500 focus:outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400"
        />
        <button
          type="button"
          aria-label="Search"
          className="h-8 px-3.5 bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs rounded-r flex items-center justify-center transition-colors cursor-pointer"
        >
          <i className="ri-search-line text-xs" />
        </button>
      </div>

      {/* Status Filter Dropdown */}
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen((v) => !v)}
          className="flex items-center gap-1.5 h-8 px-4 bg-white dark:bg-slate-800 border border-sky-400 text-sky-600 dark:text-sky-400 text-xs font-medium rounded-full hover:bg-sky-50 dark:hover:bg-slate-700/60 transition-colors cursor-pointer shadow-2xs"
        >
          <span>{statusLabel}</span>
          <i
            className={`ri-arrow-down-s-line text-xs transition-transform ${
              dropdownOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {dropdownOpen && (
          <div className="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-20 py-1 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                onStatusChange("all");
                setDropdownOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                statusFilter === "all"
                  ? "bg-sky-50 text-sky-600 font-bold dark:bg-slate-700/60 dark:text-sky-400"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
              }`}
            >
              <span>All Status</span>
              {statusFilter === "all" && <i className="ri-check-line text-xs" />}
            </button>
            <button
              type="button"
              onClick={() => {
                onStatusChange("active");
                setDropdownOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                statusFilter === "active"
                  ? "bg-sky-50 text-sky-600 font-bold dark:bg-slate-700/60 dark:text-sky-400"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
              }`}
            >
              <span>Active</span>
              {statusFilter === "active" && <i className="ri-check-line text-xs" />}
            </button>
            <button
              type="button"
              onClick={() => {
                onStatusChange("inactive");
                setDropdownOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                statusFilter === "inactive"
                  ? "bg-sky-50 text-sky-600 font-bold dark:bg-slate-700/60 dark:text-sky-400"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
              }`}
            >
              <span>Inactive</span>
              {statusFilter === "inactive" && <i className="ri-check-line text-xs" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
