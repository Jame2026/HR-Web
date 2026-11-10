import { useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useExitPermission } from "../hooks/useExitPermission";
import { useExitSettings } from "./useExitSettings";
import { ExitSettingsHeader } from "./ExitSettingsHeader";
import { ExitSettingsTabs } from "./ExitSettingsTabs";
import { ExitSettingFilterBar } from "./ExitSettingFilterBar";
import { ExitTypeTable } from "./ExitTypeTable";
import { ExitReasonTypeTable } from "./ExitReasonTypeTable";
import { ExitTypeModal } from "./ExitTypeModal";
import { ExitReasonTypeModal } from "./ExitReasonTypeModal";
import type { ExitTypeSetting, ExitReasonTypeSetting } from "./types";

export default function ExitSettingsPage() {
  const { canManageExitSettings } = useExitPermission();

  const {
    activeTab,
    setActiveTab,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    filteredExitTypes,
    filteredReasonTypes,
    saveExitType,
    toggleExitTypeStatus,
    deleteExitType,
    saveReasonType,
    toggleReasonTypeStatus,
    deleteReasonType,
  } = useExitSettings();

  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingType, setEditingType] = useState<ExitTypeSetting | null>(null);

  const [showReasonModal, setShowReasonModal] = useState(false);
  const [editingReason, setEditingReason] = useState<ExitReasonTypeSetting | null>(null);

  const handleOpenAdd = useCallback(() => {
    if (activeTab === "exit-type") {
      setEditingType(null);
      setShowTypeModal(true);
    } else {
      setEditingReason(null);
      setShowReasonModal(true);
    }
  }, [activeTab]);

  const handleEditType = useCallback((item: ExitTypeSetting) => {
    setEditingType(item);
    setShowTypeModal(true);
  }, []);

  const handleEditReason = useCallback((item: ExitReasonTypeSetting) => {
    setEditingReason(item);
    setShowReasonModal(true);
  }, []);

  if (!canManageExitSettings) {
    return (
      <div className="min-h-screen bg-white dark:bg-slate-900 p-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-3">
            <i className="ri-shield-keyhole-line text-2xl" />
          </div>
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
            Access Restricted
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Only BU CEO admin and SuperAdmin can view Exit Settings.
          </p>
          <Link
            to="/exit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#253C7D] text-white text-xs font-bold rounded-xl hover:bg-[#1f3166] transition-colors"
          >
            <i className="ri-arrow-left-s-line text-sm" />
            Back to Exit Management
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-4 sm:p-6 font-sans">
      <ExitSettingsHeader />

      <ExitSettingsTabs
        activeTab={activeTab}
        onChangeTab={setActiveTab}
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-2xs p-4 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7]">
            {activeTab === "exit-type" ? "EXIT TYPE INFO" : "REASON TYPE INFO"}
          </h2>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 text-xs font-semibold rounded transition-colors cursor-pointer"
          >
            <i className="ri-add-circle-line text-xs" />
            <span>{activeTab === "exit-type" ? "Add Exit Type" : "Add Reason Type"}</span>
          </button>
        </div>

        <ExitSettingFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
        />

        {activeTab === "exit-type" ? (
          <ExitTypeTable
            items={filteredExitTypes}
            loading={loading}
            onEdit={handleEditType}
            onToggleStatus={toggleExitTypeStatus}
            onDelete={deleteExitType}
          />
        ) : (
          <ExitReasonTypeTable
            items={filteredReasonTypes}
            loading={loading}
            onEdit={handleEditReason}
            onToggleStatus={toggleReasonTypeStatus}
            onDelete={deleteReasonType}
          />
        )}
      </div>

      <ExitTypeModal
        isOpen={showTypeModal}
        onClose={() => {
          setShowTypeModal(false);
          setEditingType(null);
        }}
        editing={editingType}
        saving={saving}
        onSave={saveExitType}
      />

      <ExitReasonTypeModal
        isOpen={showReasonModal}
        onClose={() => {
          setShowReasonModal(false);
          setEditingReason(null);
        }}
        editing={editingReason}
        saving={saving}
        onSave={saveReasonType}
      />
    </div>
  );
}
