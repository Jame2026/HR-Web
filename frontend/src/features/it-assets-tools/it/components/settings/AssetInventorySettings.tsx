import React, { memo } from "react";
import type { AssetInventorySettingsProps } from "./types";
import { useInventorySettings } from "./useInventorySettings";
import { InventorySettingsTable } from "./InventorySettingsTable";
import { InventorySettingsModal } from "./InventorySettingsModal";

export type { AssetInventorySettingsProps };

export const AssetInventorySettings: React.FC<AssetInventorySettingsProps> = memo(
  function AssetInventorySettings({ onBack, canManage = true }) {
    const {
      activeTab,
      handleTabChange,
      searchQuery,
      setSearchQuery,
      statusFilter,
      setStatusFilter,
      showStatusMenu,
      setShowStatusMenu,
      isModalOpen,
      setIsModalOpen,
      formName,
      setFormName,
      formRemark,
      setFormRemark,
      handleOpenAdd,
      handleOpenEdit,
      handleDelete,
      handleSave,
      currentItems,
    } = useInventorySettings();

    return (
      <div className="space-y-4 select-none">
        {/* Top Setting Header */}
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-normal text-slate-700 tracking-tight">Setting</h1>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-slate-300 bg-slate-100/90 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-all cursor-pointer shadow-2xs"
          >
            <i className="ri-arrow-left-line text-xs" />
            <span>Back</span>
          </button>
        </div>

        {/* Setting Navigation Sub-Tabs */}
        <div className="flex items-center gap-6 border-b border-slate-200 text-xs font-semibold">
          <button
            type="button"
            onClick={() => handleTabChange("locations")}
            className={`pb-2 transition-all cursor-pointer ${
              activeTab === "locations"
                ? "border-b-2 border-[#253C7D] text-[#253C7D] font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Locations
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("conditions")}
            className={`pb-2 transition-all cursor-pointer ${
              activeTab === "conditions"
                ? "border-b-2 border-[#253C7D] text-[#253C7D] font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Condition
          </button>
        </div>

        {/* Section Header: LOCATION INFO / CONDITION INFO */}
        <div className="flex items-center justify-between pt-2">
          <h2 className="text-xs font-bold text-[#253C7D] uppercase tracking-wider">
            {activeTab === "locations" ? "LOCATION INFO" : "CONDITION INFO"}
          </h2>
          {canManage && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#253C7D]/30 bg-white hover:bg-[#253C7D]/5 text-[#253C7D] text-xs font-semibold transition-all shadow-2xs cursor-pointer"
            >
              <i className="ri-add-circle-line text-xs" />
              <span>{activeTab === "locations" ? "Add Location" : "Add Condition"}</span>
            </button>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="flex items-center justify-between gap-3">
          {/* Search */}
          <div className="flex items-center rounded-sm border border-slate-300 focus-within:border-[#253C7D] bg-white overflow-hidden shadow-2xs max-w-xs w-full transition-colors h-8">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="flex-1 px-3 py-1 text-xs text-slate-800 placeholder-slate-400 focus:outline-none bg-transparent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-xs" />
              </button>
            )}
            <div className="bg-[#253C7D] text-white px-3 h-full flex items-center justify-center">
              <i className="ri-search-line text-xs" />
            </div>
          </div>

          {/* Status Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStatusMenu((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#253C7D]/30 bg-white hover:bg-[#253C7D]/5 text-[#253C7D] text-xs font-semibold transition-all shadow-2xs cursor-pointer h-7"
            >
              <span>Status</span>
              <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showStatusMenu && (
              <div className="absolute right-0 mt-1 w-36 bg-white rounded-md shadow-xl border border-slate-200 py-1 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
                {(["all", "Active", "Inactive"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setShowStatusMenu(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left flex items-center justify-between font-medium ${
                      statusFilter === st ? "bg-slate-50 text-[#253C7D] font-bold" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>{st === "all" ? "All Statuses" : st}</span>
                    {statusFilter === st && <i className="ri-check-line text-[#253C7D]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Table */}
        <InventorySettingsTable
          items={currentItems}
          activeTab={activeTab}
          canManage={canManage}
          onEdit={handleOpenEdit}
          onDelete={handleDelete}
        />

        {/* Add / Edit Modal */}
        <InventorySettingsModal
          isOpen={isModalOpen}
          activeTab={activeTab}
          formName={formName}
          setFormName={setFormName}
          formRemark={formRemark}
          setFormRemark={setFormRemark}
          onSave={handleSave}
          onClose={() => setIsModalOpen(false)}
        />
      </div>
    );
  }
);
