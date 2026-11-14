import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useMemo } from "react";
import { SiteStatusFilter, type SiteFilterStatus } from "./SiteStatusFilter";
import { SiteActionMenu } from "./SiteActionMenu";
import type { WorkSite } from "../../types";

interface SitesTableProps {
  sites: WorkSite[];
  sitesLoading: boolean;
  canManage: boolean;
  onCreateNew: () => void;
  onView: (site: WorkSite) => void;
  onEdit: (site: WorkSite) => void;
  onToggleStatus: (site: WorkSite) => void;
  onDelete: (site: WorkSite) => void;
}

type SortField = "name" | "site_type" | "address";
type SortOrder = "asc" | "desc";

export function SitesTable({
  sites,
  sitesLoading,
  canManage,
  onCreateNew,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: SitesTableProps) {
  const $ui = useAppUiText();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<SiteFilterStatus>("all");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortOrder("asc"); }
  };

  const filteredAndSortedSites = useMemo(() => {
    return sites
      .filter((s) => {
        if (statusFilter === "active" && s.status === "disabled") return false;
        if (statusFilter === "disabled" && s.status !== "disabled") return false;
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase().trim();
        return (
          (s.name || "").toLowerCase().includes(q) ||
          (s.site_type || "").toLowerCase().includes(q) ||
          (s.address || s.description || "").toLowerCase().includes(q) ||
          (s.city || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const valA = (sortField === "name" ? a.name : sortField === "site_type" ? a.site_type : (a.address || a.description)) || "";
        const valB = (sortField === "name" ? b.name : sortField === "site_type" ? b.site_type : (b.address || b.description)) || "";
        return sortOrder === "asc" ? valA.localeCompare(valB) : -valA.localeCompare(valB);
      });
  }, [sites, searchTerm, statusFilter, sortField, sortOrder]);

  return (
    <div className="bg-white rounded-xl border border-border shadow-2xs overflow-hidden">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-normal text-foreground">{$ui("Sites")}</h2>
          <span className="px-2 py-0.5 rounded-full bg-muted text-[11px] font-medium text-foreground">
            {sites.length}{$ui("total")}</span>
        </div>
        {canManage && (
          <button
            type="button" onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2b8de3] hover:bg-[#2272b8] text-white text-xs font-medium rounded shadow-2xs cursor-pointer transition-colors"
          >
            <i className="ri-add-circle-line text-sm" />
            <span>{$ui("Create New Site")}</span>
          </button>
        )}
      </div>

      <div className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
        <div className="flex items-center max-w-sm w-full">
          <input
            type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={$ui("Search site name, type, city...")}
            className="w-full px-3 py-1.5 bg-white border border-r-0 border-input rounded-l text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <div className="px-3 py-1.5 bg-[#2b8de3] text-white rounded-r flex items-center justify-center">
            <i className="ri-search-line text-xs" />
          </div>
        </div>
        <SiteStatusFilter status={statusFilter} onChange={setStatusFilter} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-foreground">
          <thead className="bg-muted border-b border-border text-[11px] font-semibold text-foreground select-none">
            <tr>
              <th className="py-3 px-4 w-16">{$ui("No.")}</th>
              <th onClick={() => handleSort("name")} className="py-3 px-4 cursor-pointer hover:text-[#2b8de3]">{$ui("Site Name")}{sortField === "name" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
              </th>
              <th onClick={() => handleSort("site_type")} className="py-3 px-4 cursor-pointer hover:text-[#2b8de3]">{$ui("Site Type")}{sortField === "site_type" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
              </th>
              <th onClick={() => handleSort("address")} className="py-3 px-4 cursor-pointer hover:text-[#2b8de3]">{$ui("Address")}{sortField === "address" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
              </th>
              <th className="py-3 px-4 w-20 text-right">{$ui("Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sitesLoading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted-foreground">
                  <div className="inline-block w-4 h-4 border-2 border-[#2b8de3] border-t-transparent rounded-full animate-spin mb-1" />
                  <div>{$ui("Loading sites...")}</div>
                </td>
              </tr>
            ) : filteredAndSortedSites.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted-foreground italic">{$ui("No sites found. Click \"Create New Site\" to create one.")}</td>
              </tr>
            ) : (
              filteredAndSortedSites.map((site, index) => {
                const isDisabled = site.status === "disabled";
                const displayAddr = [site.address || site.description, site.city, site.country].filter(Boolean).join(", ") || "—";
                return (
                  <tr key={site.id} className="hover:bg-accent transition-colors">
                    <td className="py-3 px-4 text-muted-foreground font-mono text-[11px]">{index + 1}</td>
                    <td className="py-3 px-4 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{site.name}</span>
                        {site.is_default && (
                          <span className="px-1.5 py-0.2 text-[9px] bg-sky-50 text-[#0088cc] rounded border border-sky-200">{$ui("Default")}</span>
                        )}
                        {isDisabled && (
                          <span className="px-1.5 py-0.5 bg-[#f0ad4e] text-white text-[9.5px] font-semibold rounded">{$ui("Disabled")}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-foreground">{site.site_type || $ui("Store")}</td>
                    <td className="py-3.5 px-4 text-foreground truncate max-w-md">{displayAddr}</td>
                    <td className="py-3.5 px-4 text-right">
                      <SiteActionMenu
                        site={site} canManage={canManage}
                        onView={onView} onEdit={onEdit}
                        onToggleStatus={onToggleStatus} onDelete={onDelete}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
