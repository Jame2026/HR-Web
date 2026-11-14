import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { STATIONERY_CATEGORIES } from "../../constants";

interface StationeryFilterBarProps {
  stationeryTab: "inventory" | "requests";
  setStationeryTab: (tab: "inventory" | "requests") => void;
  search: string;
  setSearch: (s: string) => void;
  categoryFilter: string;
  setCategoryFilter: (c: string) => void;
  stockStatusFilter: "all" | "in_stock" | "low_stock" | "out_of_stock";
  setStockStatusFilter: (st: "all" | "in_stock" | "low_stock" | "out_of_stock") => void;
  requestStatusFilter: "all" | "pending" | "approved" | "issued" | "rejected";
  setRequestStatusFilter: (st: "all" | "pending" | "approved" | "issued" | "rejected") => void;
  canManage: boolean;
  onOpenNewItem: () => void;
  onOpenNewRequest: () => void;
  itemsCount: number;
  requestsCount: number;
}

export function StationeryFilterBar({
  stationeryTab,
  setStationeryTab,
  search,
  setSearch,
  categoryFilter,
  setCategoryFilter,
  stockStatusFilter,
  setStockStatusFilter,
  requestStatusFilter,
  setRequestStatusFilter,
  canManage,
  onOpenNewItem,
  onOpenNewRequest,
  itemsCount,
  requestsCount,
}: StationeryFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      {/* Sub-tab pills & Primary Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center bg-muted p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setStationeryTab("inventory")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              stationeryTab === "inventory"
                ? "bg-white text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-stack-line text-sm" />
            <span>{$ui("Inventory Stock")}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-muted text-foreground font-bold">
              {itemsCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStationeryTab("requests")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              stationeryTab === "requests"
                ? "bg-white text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-hand-coin-line text-sm" />
            <span>{$ui("Supply Requisitions")}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-muted text-foreground font-bold">
              {requestsCount}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenNewRequest()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-primary/10 text-primary hover:bg-primary/20 transition-all cursor-pointer"
          >
            <i className="ri-hand-coin-line text-sm" />
            <span>{$ui("Request Supplies")}</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={onOpenNewItem}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-[#1f3268] shadow-2xs transition-all cursor-pointer"
            >
              <i className="ri-add-line text-base font-bold" />
              <span>{$ui("Add Supply Item")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Dropdowns */}
      <div className="bg-white rounded-2xl p-3 border border-border shadow-2xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              stationeryTab === "inventory"
                ? $ui("Search supply name, SKU, or storage location...")
                : $ui("Search requester, item name, or department...")
            }
            className="w-full pl-9 pr-4 py-2 bg-muted border border-border rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
          />
        </div>

        {stationeryTab === "inventory" ? (
          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="all">{$ui("All Categories")}</option>
              {STATIONERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={stockStatusFilter}
              onChange={(e) => setStockStatusFilter(e.target.value as any)}
              className="px-3 py-2 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="all">{$ui("All Stock Statuses")}</option>
              <option value="in_stock">{$ui("In Stock Only")}</option>
              <option value="low_stock">{$ui("Low Stock Alerts")}</option>
              <option value="out_of_stock">{$ui("Out of Stock")}</option>
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={requestStatusFilter}
              onChange={(e) => setRequestStatusFilter(e.target.value as any)}
              className="px-3 py-2 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="all">{$ui("All Requisition Statuses")}</option>
              <option value="pending">{$ui("Pending")}</option>
              <option value="approved">{$ui("Approved")}</option>
              <option value="issued">{$ui("Issued")}</option>
              <option value="rejected">{$ui("Declined")}</option>
            </select>
          </div>
        )}
      </div>
    </div>
  );
}
