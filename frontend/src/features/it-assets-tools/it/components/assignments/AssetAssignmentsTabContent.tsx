import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useMemo } from "react";
import type { ITAsset, ITTabType, AssetHistoryEvent, Employee } from "../../types";
import { AssetAssignmentModal } from "./AssetAssignmentModal";
import { AssetNavDropdown } from "../navigation/AssetNavDropdown";

interface AssetAssignmentsTabContentProps {
  assets: ITAsset[];
  history: AssetHistoryEvent[];
  employees: Employee[];
  onCreateAsset: () => void;
  onAssignAsset: (asset: ITAsset, employeeId: string) => Promise<boolean>;
  canManage?: boolean;
  onSelectTab: (tab: ITTabType) => void;
  onReturnAsset: (asset: ITAsset) => Promise<boolean>;
}

export const AssetAssignmentsTabContent: React.FC<AssetAssignmentsTabContentProps> = ({
  assets,
  history,
  employees,
  onCreateAsset,
  onAssignAsset,
  canManage = true,
  onSelectTab,
  onReturnAsset,
}) => {
  const $ui = useAppUiText();
  const [actionMode, setActionMode] = useState<"assign" | "return" | null>(null);
  const hasAvailableAssets = assets.some(asset => !asset.employee_id && asset.status === "inventory");
  const hasAssignedAssets = assets.some(asset => asset.employee_id);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Assigned" | "Returned">("All");

  const [returningId, setReturningId] = useState<string | null>(null);
  const assignmentsList = useMemo(() => {
    const records = new Map<string, {
      id: string; assetName: string; assetTag: string; assignedTo: string;
      department: string; assignedDate: string; returnDate: string | null;
      condition: string; status: string; rawAsset: ITAsset | undefined;
    }>();
    // Returned events replace their matching assignment, preserving the real employee and dates.
    for (const event of [...history].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
      const meta = event.metadata;
      if (!meta?.assignment_id || !["Assigned", "Returned"].includes(event.action)) continue;
      if (event.action === "Assigned" && records.get(meta.assignment_id)?.status === "Returned") continue;
      records.set(meta.assignment_id, {
        id: meta.assignment_id, assetName: meta.asset_name || "Unknown", assetTag: meta.asset_tag || "—",
        assignedTo: meta.employee_name || "Unknown", department: meta.department || "—",
        assignedDate: meta.assigned_at ? new Date(meta.assigned_at).toLocaleDateString() : "Unknown",
        returnDate: event.action === "Returned" ? new Date(event.created_at).toLocaleDateString() : null,
        condition: meta.condition || "—", status: event.action,
        rawAsset: assets.find(asset => asset.id === event.entity_id && asset.employee_id === meta.employee_id),
      });
    }
    // Existing assignments have no invented dates or synthetic history.
    for (const asset of assets.filter(asset => asset.employee_id)) {
      if ([...records.values()].some(row => row.status === "Assigned" && row.rawAsset?.id === asset.id)) continue;
      records.set(asset.id, {
        id: asset.id, assetName: asset.name, assetTag: asset.asset_tag || "—",
        assignedTo: asset.employees ? `${asset.employees.last_name} ${asset.employees.first_name}` : "Unknown",
        department: asset.employees?.department || "—", assignedDate: "Unknown", returnDate: null,
        condition: asset.condition || "—", status: "Assigned", rawAsset: asset,
      });
    }
    return [...records.values()].reverse();
  }, [assets, history]);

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
    if (!canManage || !item.rawAsset || returningId) return;
    if (!window.confirm(appUiText("Mark {{value0}} as returned to inventory?", { value0: item.assetName }))) return;
    setReturningId(item.id);
    try { await onReturnAsset(item.rawAsset); }
    finally { setReturningId(null); }
  };

  return (
    <div className="space-y-4 select-none">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-base font-medium text-foreground tracking-tight">{$ui("Assignment and Return")}</h1>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onCreateAsset} className="asset-action inline-flex items-center gap-1.5 border border-input bg-white text-foreground">
              <i className="ri-add-line" aria-hidden="true" />{$ui("Create")}
            </button>
            <button type="button" onClick={() => setActionMode("assign")} disabled={!hasAvailableAssets} title={!hasAvailableAssets ? $ui("No available assets") : undefined} className="asset-action inline-flex items-center gap-1.5 bg-primary text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed">
              <i className="ri-user-add-line" aria-hidden="true" />{$ui("Assign")}
            </button>
            <button type="button" onClick={() => setActionMode("return")} disabled={!hasAssignedAssets} title={!hasAssignedAssets ? $ui("No assigned assets") : undefined} className="asset-action inline-flex items-center gap-1.5 border border-input bg-white text-foreground disabled:opacity-50 disabled:cursor-not-allowed">
              <i className="ri-arrow-go-back-line" aria-hidden="true" />{$ui("Return")}
            </button>
          </div>
        )}
      </div>

      {/* Asset Navigation Trigger on left */}
      <div className="flex items-center gap-4">
        <AssetNavDropdown currentTab="assignments" onSelectTab={onSelectTab} />
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-transparent">
        {/* Search */}
        <div className="flex items-center rounded-sm border border-input focus-within:border-primary bg-white overflow-hidden shadow-none max-w-xs w-full transition-colors asset-search h-10">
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
              className={`px-3 py-1 asset-segment rounded text-xs font-medium border transition-colors cursor-pointer ${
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
      <div className="asset-table-panel overflow-x-auto bg-white border border-border rounded-sm shadow-none">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-white text-[11px] font-medium text-foreground">
              <th className="px-4 py-3 w-14">{$ui("No.")}</th>
              <th className="px-4 py-3">{$ui("Asset")}</th>
              <th className="px-4 py-3">{$ui("Tag #")}</th>
              <th className="px-4 py-3">{$ui("Assigned To")}</th>
              <th className="px-4 py-3">{$ui("Department")}</th>
              <th className="px-4 py-3">{$ui("Assigned Date")}</th>
              <th className="px-4 py-3">{$ui("Return Date")}</th>
              <th className="px-4 py-3">{$ui("Condition")}</th>
              <th className="px-4 py-3">{$ui("Status")}</th>
              {canManage && <th className="px-4 py-3 text-right">{$ui("Action")}</th>}
            </tr>
          </thead>
          <tbody>
            {filteredAssignments.length === 0 ? (
              <tr>
                <td
                  colSpan={canManage ? 10 : 9}
                  className="py-6 px-4 text-center bg-[#f4f6f9] border-t border-border text-xs font-medium text-foreground"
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
                  <td className="px-4 py-3">{item.returnDate || "—"}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-muted text-foreground">
                      {item.condition}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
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
                      {item.status === "Assigned" && item.rawAsset?.employee_id ? (
                        <button
                          type="button"
                          disabled={returningId !== null}
                          onClick={() => void handleReturnAsset(item)}
                          className="px-2.5 py-1 text-xs text-primary hover:bg-primary/10 rounded font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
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
      {canManage && actionMode && (
        <AssetAssignmentModal
          key={actionMode}
          mode={actionMode}
          assets={assets}
          employees={employees}
          onClose={() => setActionMode(null)}
          onAssign={onAssignAsset}
          onReturn={onReturnAsset}
        />
      )}
    </div>
  );
};
