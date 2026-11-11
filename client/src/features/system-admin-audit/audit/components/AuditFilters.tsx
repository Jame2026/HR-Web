import { memo, useState, useRef, useEffect } from "react";
import type { AuditFiltersProps, ActiveDropdownType } from "./filters/auditFilterConstants";
import { AuditBuDropdown } from "./filters/AuditBuDropdown";
import { AuditScopeDropdown } from "./filters/AuditScopeDropdown";
import { AuditModuleDropdown } from "./filters/AuditModuleDropdown";
import { AuditActionDropdown } from "./filters/AuditActionDropdown";

export const AuditFilters = memo(function AuditFilters({
  search,
  setSearch,
  moduleFilter,
  setModuleFilter,
  actionFilter,
  setActionFilter,
  buFilter,
  setBuFilter,
  availableBusinessUnits,
  scopeFilter,
  setScopeFilter,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  onClearAll,
}: AuditFiltersProps) {
  const [activeDropdown, setActiveDropdown] = useState<ActiveDropdownType>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActiveDropdown(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isFiltered =
    moduleFilter !== "all" ||
    actionFilter !== "all" ||
    buFilter !== "all" ||
    scopeFilter !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    Boolean(search);

  return (
    <div
      ref={containerRef}
      className="bg-white border border-gray-100 rounded-xl p-4 mb-5 flex flex-wrap gap-3 items-center relative z-20"
    >
      {/* Search Input */}
      <div className="relative flex-1 min-w-[200px]">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
        <input
          type="text"
          placeholder="Search logs, actor, BU, reason..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-[38px] pl-9 pr-4 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#253C7D]/30 placeholder-gray-400"
        />
      </div>

      {/* BU Selector */}
      <AuditBuDropdown
        buFilter={buFilter}
        setBuFilter={setBuFilter}
        availableBusinessUnits={availableBusinessUnits}
        isOpen={activeDropdown === "bu"}
        onToggle={() => setActiveDropdown((prev) => (prev === "bu" ? null : "bu"))}
        onClose={() => setActiveDropdown(null)}
      />

      {/* Cross-BU Scope Selector */}
      <AuditScopeDropdown
        scopeFilter={scopeFilter}
        setScopeFilter={setScopeFilter}
        isOpen={activeDropdown === "scope"}
        onToggle={() => setActiveDropdown((prev) => (prev === "scope" ? null : "scope"))}
        onClose={() => setActiveDropdown(null)}
      />

      {/* Module Selector */}
      <AuditModuleDropdown
        moduleFilter={moduleFilter}
        setModuleFilter={setModuleFilter}
        isOpen={activeDropdown === "module"}
        onToggle={() => setActiveDropdown((prev) => (prev === "module" ? null : "module"))}
        onClose={() => setActiveDropdown(null)}
      />

      {/* Action Selector */}
      <AuditActionDropdown
        actionFilter={actionFilter}
        setActionFilter={setActionFilter}
        isOpen={activeDropdown === "action"}
        onToggle={() => setActiveDropdown((prev) => (prev === "action" ? null : "action"))}
        onClose={() => setActiveDropdown(null)}
      />

      {/* Date Pickers */}
      <input
        type="date"
        value={dateFrom}
        onChange={(e) => setDateFrom(e.target.value)}
        className="h-[38px] px-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#253C7D]/30 cursor-pointer text-gray-700"
      />

      <input
        type="date"
        value={dateTo}
        onChange={(e) => setDateTo(e.target.value)}
        className="h-[38px] px-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#253C7D]/30 cursor-pointer text-gray-700"
      />

      {/* Clear All */}
      {isFiltered && (
        <button
          type="button"
          onClick={onClearAll}
          className="h-[38px] px-3 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <i className="ri-filter-off-line text-base" />
          <span>Clear all</span>
        </button>
      )}
    </div>
  );
});
