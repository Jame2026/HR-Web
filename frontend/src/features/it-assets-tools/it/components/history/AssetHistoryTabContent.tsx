import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useMemo } from "react";
import type { AssetHistoryEvent, ITTabType } from "../../types";
import { AssetNavDropdown } from "../navigation/AssetNavDropdown";

interface AssetHistoryTabContentProps {
  history: AssetHistoryEvent[];
  onSelectTab: (tab: ITTabType) => void;
}

export const AssetHistoryTabContent: React.FC<AssetHistoryTabContentProps> = ({
  history,
  onSelectTab,
}) => {
  const $ui = useAppUiText();
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("All");

  const historyLogs = useMemo(() => history.map(event => ({
    id: event.id,
    timestamp: new Date(event.created_at).toLocaleString(),
    assetName: event.metadata?.asset_name || "Unknown",
    action: event.action,
    performedBy: event.actor_name || "Unknown",
    details: event.description || "",
  })), [history]);

  const filteredLogs = useMemo(() => {
    return historyLogs.filter((log) => {
      if (actionFilter !== "All" && log.action !== actionFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          log.assetName.toLowerCase().includes(q) ||
          log.performedBy.toLowerCase().includes(q) ||
          log.details.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [historyLogs, searchQuery, actionFilter]);

  return (
    <div className="space-y-4 select-none">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-base font-medium text-foreground tracking-tight">{$ui("History")}</h1>
      </div>

      {/* Asset Navigation Trigger on left */}
      <div className="flex items-center gap-4">
        <AssetNavDropdown currentTab="history" onSelectTab={onSelectTab} />
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-transparent">
        {/* Search */}
        <div className="flex items-center rounded-sm border border-input focus-within:border-primary bg-white overflow-hidden shadow-none max-w-xs w-full transition-colors asset-search h-10">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search history...")}
            className="flex-1 px-3 py-1 text-xs text-foreground placeholder-slate-400 focus:outline-none bg-transparent"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="p-1 text-muted-foreground hover:text-foreground transition-colors"
            >
              <i className="ri-close-line text-xs" />
            </button>
          )}
          <div className="bg-primary text-primary-foreground px-3 h-full flex items-center justify-center">
            <i className="ri-search-line text-xs" />
          </div>
        </div>

        {/* Action filter */}
        <div className="flex items-center gap-2">
          {(["All", "Created", "Assigned", "Returned", "Maintenance", "Updated", "Status Change", "Deleted"] as const).map((act) => (
            <button
              key={act}
              type="button"
              onClick={() => setActionFilter(act)}
              className={`px-3 py-1 asset-segment rounded text-xs font-medium border transition-colors cursor-pointer ${
                actionFilter === act
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-white text-foreground border-border hover:bg-accent"
              }`}
            >
              {act}
            </button>
          ))}
        </div>
      </div>

      {/* History Table */}
      <div className="asset-table-panel overflow-x-auto bg-white border border-border rounded-sm shadow-none">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-white text-[11px] font-medium text-foreground">
              <th className="px-4 py-3 w-14">{$ui("No.")}</th>
              <th className="px-4 py-3 w-40">{$ui("Date & Time")}</th>
              <th className="px-4 py-3">{$ui("Asset")}</th>
              <th className="px-4 py-3 w-32">{$ui("Action")}</th>
              <th className="px-4 py-3 w-36">{$ui("Performed By")}</th>
              <th className="px-4 py-3">{$ui("Details")}</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-6 px-4 text-center bg-[#f4f6f9] border-t border-border text-xs font-medium text-foreground"
                >{$ui("No records found")}</td>
              </tr>
            ) : (
              filteredLogs.map((log, idx) => (
                <tr key={log.id} className="border-b border-border hover:bg-accent transition-colors">
                  <td className="px-4 py-3 text-foreground font-medium">{idx + 1}</td>
                  <td className="px-4 py-3 text-foreground font-mono text-[11px]">{log.timestamp}</td>
                  <td className="px-4 py-3 font-medium text-foreground">{log.assetName}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        log.action === "Created"
                          ? "bg-muted text-foreground border-border"
                          : log.action === "Assigned"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : log.action === "Maintenance"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-foreground font-medium">{log.performedBy}</td>
                  <td className="px-4 py-3 text-foreground">{log.details}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
