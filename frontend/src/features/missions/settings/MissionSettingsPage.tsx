import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePermissions } from "@/features/auth";
import { useMissionSettings } from "../hooks/useMissionSettings";
import { MissionTypeTable } from "./components/MissionTypeTable";
import { MissionTypeFormModal } from "./components/MissionTypeFormModal";

export default function MissionSettingsPage() {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const { isAdmin, isSuperAdmin, loading: permsLoading } = usePermissions();

  const {
    filteredTypes,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    isStatusDropdownOpen,
    setIsStatusDropdownOpen,
    statusDropdownRef,
    activeActionId,
    setActiveActionId,
    modalOpen,
    setModalOpen,
    editingType,
    code,
    setCode,
    name,
    setName,
    remark,
    setRemark,
    status,
    setStatus,
    handleOpenAdd,
    handleOpenEdit,
    handleSave,
    handleToggleStatus,
    handleDelete,
  } = useMissionSettings();

  // Close status dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(e.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [statusDropdownRef, setIsStatusDropdownOpen]);

  if (!permsLoading && !isAdmin && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-6 font-sans">
        <div className="p-6 bg-white border border-border rounded-2xl max-w-md mx-auto text-center space-y-3 shadow-sm">
          <i className="ri-shield-keyhole-line text-3xl text-rose-500" />
          <h3 className="text-base font-bold text-foreground">{$ui("Permission Denied")}</h3>
          <p className="text-xs text-muted-foreground">{$ui("Only Administrators have permission to modify mission settings.")}</p>
          <Link
            to="/missions"
            className="inline-block px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded cursor-pointer"
          >{$ui("Back to Missions")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white p-4 sm:p-6 lg:p-8 w-full space-y-6 font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-2">
        <h1 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("MISSION TYPE INFO")}</h1>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
          >
            <i className="ri-add-circle-line text-sm" />
            <span>{$ui("Add More Mission Type")}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/missions")}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-muted hover:bg-slate-200 dark:bg-slate-800 text-foreground rounded text-xs font-medium cursor-pointer transition-colors border border-border shadow-2xs"
          >
            <i className="ri-arrow-left-line text-xs" />
            <span>{$ui("Back")}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar with Search + Status dropdown */}
      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="flex items-center max-w-sm w-full">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={$ui("Search...")}
            className="flex-1 px-3 py-1.5 bg-white border border-input rounded-l text-xs focus:outline-none focus:border-sky-500 text-foreground"
          />
          <button
            type="button"
            className="px-3 py-1.5 bg-primary hover:bg-[#1E3066] text-primary-foreground rounded-r flex items-center justify-center transition-colors cursor-pointer border border-primary"
          >
            <i className="ri-search-line text-xs" />
          </button>
        </div>

        {/* Status Dropdown */}
        <div className="relative" ref={statusDropdownRef}>
          <button
            type="button"
            onClick={() => setIsStatusDropdownOpen((prev) => !prev)}
            className="px-3.5 py-1.5 rounded-full border border-sky-400 bg-white text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <span>
              {statusFilter === "all" ? $ui("Status") : statusFilter === "active" ? $ui("Active") : $ui("Disabled")}
            </span>
            <i className="ri-arrow-down-s-line text-xs" />
          </button>

          {isStatusDropdownOpen && (
            <div className="absolute right-0 mt-1.5 w-36 rounded-md shadow-lg bg-white border border-border py-1 z-30 animate-in fade-in-50 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setIsStatusDropdownOpen(false);
                }}
                className={`w-full text-left px-3.5 py-1.5 hover:bg-accent cursor-pointer ${
                  statusFilter === "all" ? "font-bold text-sky-600" : "text-foreground"
                }`}
              >{$ui("All Status")}</button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("active");
                  setIsStatusDropdownOpen(false);
                }}
                className={`w-full text-left px-3.5 py-1.5 hover:bg-accent cursor-pointer ${
                  statusFilter === "active" ? "font-bold text-sky-600" : "text-foreground"
                }`}
              >{$ui("Active")}</button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("disabled");
                  setIsStatusDropdownOpen(false);
                }}
                className={`w-full text-left px-3.5 py-1.5 hover:bg-accent cursor-pointer ${
                  statusFilter === "disabled" ? "font-bold text-sky-600" : "text-foreground"
                }`}
              >{$ui("Disabled")}</button>
            </div>
          )}
        </div>
      </div>

      {/* Mission Types Table */}
      <MissionTypeTable
        types={filteredTypes}
        activeActionId={activeActionId}
        onToggleAction={(id) => setActiveActionId((prev) => (prev === id ? null : id))}
        onCloseAction={() => setActiveActionId(null)}
        onEdit={handleOpenEdit}
        onToggleStatus={handleToggleStatus}
        onDelete={handleDelete}
      />

      {/* Modal Dialog */}
      <MissionTypeFormModal
        isOpen={modalOpen}
        editingType={editingType}
        code={code}
        setCode={setCode}
        name={name}
        setName={setName}
        remark={remark}
        setRemark={setRemark}
        status={status}
        setStatus={setStatus}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
