import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo } from "react";
import { ContractTypeActionMenu } from "./ContractTypeActionMenu";
import { ContractTypeStatusFilter } from "./ContractTypeStatusFilter";
import type { ContractType } from "../../types";

interface ContractTypesTableProps {
  contractTypes: ContractType[];
  loading: boolean;
  canManage?: boolean;
  onCreateNew: () => void;
  onView: (item: ContractType) => void;
  onEdit: (item: ContractType) => void;
  onToggleStatus: (item: ContractType) => void;
  onDelete: (item: ContractType) => void;
}

type SortField = "name" | "term" | "alert_days_before" | "sort_order";
type SortDirection = "asc" | "desc";

export function ContractTypesTable({
  contractTypes,
  loading,
  canManage = true,
  onCreateNew,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: ContractTypesTableProps) {
  const $ui = useAppUiText();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("all");
  const [sortField, setSortField] = useState<SortField>("sort_order");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const filteredAndSorted = useMemo(() => {
    let result = [...contractTypes];

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((t) => (t.status || "active") === statusFilter);
    }

    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) =>
          t.name?.toLowerCase().includes(q) ||
          t.term?.toLowerCase().includes(q)
      );
    }

    // Sort
    result.sort((a, b) => {
      let valA: string | number = "";
      let valB: string | number = "";

      if (sortField === "name") {
        valA = a.name || "";
        valB = b.name || "";
      } else if (sortField === "term") {
        valA = a.term || "";
        valB = b.term || "";
      } else if (sortField === "alert_days_before") {
        valA = a.alert_days_before ?? 0;
        valB = b.alert_days_before ?? 0;
      } else if (sortField === "sort_order") {
        valA = a.sort_order ?? 0;
        valB = b.sort_order ?? 0;
      }

      if (typeof valA === "number" && typeof valB === "number") {
        return sortDirection === "asc" ? valA - valB : valB - valA;
      }

      return sortDirection === "asc"
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });

    return result;
  }, [contractTypes, search, statusFilter, sortField, sortDirection]);

  return (
    <div className="bg-white rounded-xl border border-border shadow-2xs overflow-hidden">
      {/* Top Bar with Title and Create Button */}
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">{$ui("Contract Types")}</h2>
        {canManage && (
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2b8de3] hover:bg-[#2272b8] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer transition-colors"
          >
            <i className="ri-add-circle-line text-sm" />
            <span>{$ui("Create New Contract Type")}</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="px-6 py-3 border-b border-border flex flex-wrap items-center justify-between gap-4">
        {/* Search input with blue magnifying glass icon */}
        <div className="relative flex items-center max-w-sm w-full">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={$ui("Search...")}
            className="w-full pl-3 pr-10 py-1.5 bg-white border border-input rounded-l text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
          />
          <button
            type="button"
            className="px-3 py-1.5 bg-[#2b8de3] text-white rounded-r border border-[#2b8de3] flex items-center justify-center cursor-pointer hover:bg-[#2272b8] transition-colors"
          >
            <i className="ri-search-line text-xs" />
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2">
          <ContractTypeStatusFilter
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border text-foreground font-semibold bg-muted">
              <th className="py-3 px-6 w-16">{$ui("No.")}</th>
              <th
                onClick={() => handleSort("name")}
                className="py-3 px-6 cursor-pointer select-none hover:text-[#2b8de3] transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <span>{$ui("Contract Type Name")}</span>
                  <i className="ri-arrow-up-down-line text-muted-foreground text-xs" />
                </div>
              </th>
              <th className="py-3 px-6">{$ui("Term")}</th>
              <th className="py-3 px-6">{$ui("Alert")}</th>
              <th className="py-3 px-6 text-right w-24"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-foreground">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-muted-foreground">
                  <div className="inline-flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-[#2b8de3] border-t-transparent rounded-full animate-spin" />
                    <span>{$ui("Loading contract types...")}</span>
                  </div>
                </td>
              </tr>
            ) : filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-muted-foreground">{$ui("No contract types found.")}</td>
              </tr>
            ) : (
              filteredAndSorted.map((item, index) => {
                const isDisabled = item.status === "disabled";
                return (
                  <tr
                    key={item.id || index}
                    className="hover:bg-accent transition-colors"
                  >
                    <td className="py-3.5 px-6 font-normal text-foreground">
                      {index + 1}
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-medium text-foreground">
                          {item.name}
                        </span>
                        {isDisabled && (
                          <span className="inline-block px-1.5 py-0.5 bg-[#f0ad4e] text-white text-[9.5px] font-semibold rounded leading-none shadow-2xs">{$ui("Disabled")}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {item.term && item.term !== "None" && (
                          <span className="px-2 py-0.5 bg-slate-200 dark:bg-slate-700 text-foreground text-[11px] rounded font-medium">
                            {item.term}
                          </span>
                        )}
                        {item.period_months != null && (
                          <span className="px-2 py-0.5 bg-slate-200 dark:bg-slate-700 text-foreground text-[11px] rounded">{$ui("Period :")}{item.period_months}{$ui("Month(s)")}</span>
                        )}
                        {item.term === "None" && !item.period_months && (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-6">
                      <span className="px-2.5 py-0.5 bg-slate-200 dark:bg-slate-700 text-foreground text-[11px] rounded">
                        {item.alert_days_before ?? 0}{$ui("days before ending this contract type.")}</span>
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {canManage && (
                        <ContractTypeActionMenu
                          contractType={item}
                          onView={onView}
                          onEdit={onEdit}
                          onToggleStatus={onToggleStatus}
                          onDelete={onDelete}
                        />
                      )}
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
