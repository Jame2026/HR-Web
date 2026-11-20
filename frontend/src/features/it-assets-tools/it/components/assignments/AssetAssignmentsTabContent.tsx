import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useMemo } from "react";
import type { ITAsset, ITTabType } from "../../types";
import { AssetNavDropdown } from "../navigation/AssetNavDropdown";
import { toast } from "@/components/Toast";

interface AssetAssignmentsTabContentProps {
  assets: ITAsset[];
  canManage?: boolean;
  onSelectTab: (tab: ITTabType) => void;
  onUpdateAsset?: (asset: ITAsset) => void;
}

export const AssetAssignmentsTabContent: React.FC<AssetAssignmentsTabContentProps> = ({
  assets,
  canManage = true,
  onSelectTab,
  onUpdateAsset,
}) => {
  const $ui = useAppUiText();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Assigned" | "Returned">("All");

  // Track assigned assets
  const assignmentsList = useMemo(() => {
    return assets.map((a, idx) => ({
      id: a.id,
      assetName: a.name,
      assetTag: a.asset_tag,
      type: a.type || a.category || "General",
      assignedTo: a.employees
        ? `${a.employees.last_name} ${a.employees.first_name}`
        : a.employee_id
        ? "Assigned User"
        : null,
      department: a.employees?.department || "General",
      assignedDate: a.purchase_date || "2026-01-15",
      returnDate: a.status === "inventory" ? "2026-02-01" : null,
      condition: a.condition || "Good",
      status: a.status === "active" || a.employee_id ? "Assigned" : "Returned",
      rawAsset: a,
      no: idx + 1,
    }));
  }, [assets]);

  const filteredAssignments = useMemo(() => {
    return assignmentsList.filter((item) => {
      if (statusFilter !== "All" && item.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          item.assetName.toLowerCase().includes(q) ||
          item.assetTag.toLowerCase().includes(q) ||
          (item.assignedTo && item.assignedTo.toLowerCase().includes(q)) ||
          item.department.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [assignmentsList, searchQuery, statusFilter]);

  const handleReturnAsset = async (item: (typeof assignmentsList)[0]) => {
    if (!canManage) return;
    if (await confirmAction(appUiText("Mark {{value0}} as returned to inventory?", { value0: (item.assetName) }))) {
      if (onUpdateAsset) {
        onUpdateAsset({
          ...item.rawAsset,
          employee_id: null,
          status: "inventory",
        });
      }
      toast(appUiText("Asset Returned"), appUiText("{{value0}} returned to stock.", { value0: (item.assetName) }), "success");
    }
  };

  return (
    <div className="space-y-4 select-none">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-normal text-foreground tracking-tight">{$ui("Assignment and Return")}</h1>
      </div>

      {/* Asset Navigation Trigger on left */}
      <div className="flex items-center gap-4">
        <AssetNavDropdown currentTab="assignments" onSelectTab={onSelectTab} />
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-transparent">
        {/* Search */}
        <div className="flex items-center rounded-sm border border-input focus-within:border-primary bg-white overflow-hidden shadow-2xs max-w-xs w-full transition-colors h-8">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search assignments...")}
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

        {/* Status filters */}
        <div className="flex items-center gap-2">
          {(["All", "Assigned", "Returned"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === st
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-white text-foreground border-border hover:bg-accent"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Assignments Table */}
      <div className="overflow-x-auto bg-white border border-border rounded-sm shadow-2xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-white text-[11px] font-semibold text-foreground">
              <th className="px-4 py-3 w-14">{$ui("No.")}</th>
              <th className="px-4 py-3">{$ui("Asset")}</th>
              <th className="px-4 py-3">{$ui("Tag #")}</th>
              <th className="px-4 py-3">{$ui("Assigned To")}</th>
              <th className="px-4 py-3">{$ui("Department")}</th>
              <th className="px-4 py-3">{$ui("Assigned Date")}</th>
              <th className="px-4 py-3">{$ui("Condition")}</th>
              <th className="px-4 py-3">{$ui("Status")}</th>
              {canManage && <th className="px-4 py-3 text-right">{$ui("Action")}</th>}
            </tr>
          </thead>
          <tbody>
            {filteredAssignments.length === 0 ? (
              <tr>
                <td
                  colSpan={canManage ? 9 : 8}
                  className="py-6 px-4 text-center bg-[#f4f6f9] border-t border-border text-xs font-bold text-foreground"
                >{$ui("No records found")}</td>
              </tr>
            ) : (
              filteredAssignments.map((item, idx) => (
                <tr key={item.id} className="border-b border-border hover:bg-accent transition-colors">
                  <td className="px-4 py-3 text-foreground font-medium">{idx + 1}</td>
                  <td className="px-4 py-3 font-medium text-foreground">{item.assetName}</td>
                  <td className="px-4 py-3 text-foreground">{item.assetTag}</td>
                  <td className="px-4 py-3 text-foreground font-medium">{item.assignedTo || "—"}</td>
                  <td className="px-4 py-3 text-foreground">{item.department}</td>
                  <td className="px-4 py-3 text-foreground">{item.assignedDate}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-muted text-foreground">
                      {item.condition}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        item.status === "Assigned"
                          ? "bg-primary/10 text-primary border-primary/20"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3 text-right">
                      {item.status === "Assigned" ? (
                        <button
                          type="button"
                          onClick={() => handleReturnAsset(item)}
                          className="px-2.5 py-1 text-xs text-primary hover:bg-primary/10 rounded font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                        >
                          <i className="ri-arrow-go-back-line text-xs" />
                          <span>{$ui("Return")}</span>
                        </button>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
