import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useWarningPermission } from "../hooks/useWarningPermission";
import { useWarningSettings } from "./useWarningSettings";
import { WarningTypeModal } from "./WarningTypeModal";
import { WarningSettingsTable } from "./WarningSettingsTable";
import type { WarningTypeSetting } from "./types";

export default function WarningSettingsPage() {
  const { canManageWarningSettings } = useWarningPermission();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WarningTypeSetting | null>(null);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);

  const {
    warningTypes,
    rawWarningTypes,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    saveWarningType,
    toggleStatus,
    deleteWarningType,
  } = useWarningSettings();

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setShowStatusMenu(false);
      }
    };
    if (showStatusMenu) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showStatusMenu]);

  if (!canManageWarningSettings) {
    return (
      <div className="min-h-screen bg-white dark:bg-slate-900 p-6 flex items-center justify-center font-sans">
        <div className="max-w-md w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-3">
            <i className="ri-shield-keyhole-line text-2xl" />
          </div>
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">Access Restricted</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Only BU CEO admin and SuperAdmin can view Warning Settings.
          </p>
          <Link
            to="/warnings"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#253C7D] text-white text-xs font-bold rounded-xl hover:bg-[#1f3166] transition-colors"
          >
            <i className="ri-arrow-left-s-line text-sm" />
            Back to Warnings
          </Link>
        </div>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item: WarningTypeSetting) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-4 sm:p-6 lg:p-8 w-full space-y-4 font-sans">
      <div className="flex items-center justify-between pb-1">
        <h1 className="text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight">
          Warning Setting
        </h1>
        <Link
          to="/warnings"
          className="flex items-center gap-1.5 px-3 py-1 bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded transition-colors shadow-2xs cursor-pointer"
        >
          <i className="ri-arrow-left-line text-xs" />
          <span>Back</span>
        </Link>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between pb-1">
          <h3 className="text-xs font-bold text-[#0284c7] tracking-wider uppercase">
            WARNING TYPE INFO
          </h3>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer bg-white dark:bg-slate-900 font-semibold"
          >
            <i className="ri-add-circle-line text-xs" />
            <span>Add More Warning Type</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-l bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:border-sky-500 w-48 sm:w-60"
            />
            <button
              type="button"
              className="bg-[#0284c7] hover:bg-sky-700 text-white px-3 py-1.5 rounded-r text-xs flex items-center justify-center transition-colors cursor-pointer"
            >
              <i className="ri-search-line" />
            </button>
          </div>

          <div className="relative" ref={statusRef}>
            <button
              type="button"
              onClick={() => setShowStatusMenu(!showStatusMenu)}
              className="px-3.5 py-1 text-xs rounded-full border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer bg-white dark:bg-slate-900 font-medium"
            >
              <span>
                {statusFilter === "all" ? "Status" : statusFilter === "active" ? "Active" : "Inactive"}
              </span>
              <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showStatusMenu && (
              <div className="absolute right-0 top-full mt-1 z-30 w-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg py-1 text-xs">
                {(["all", "active", "inactive"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setShowStatusMenu(false);
                    }}
                    className={`flex w-full px-3 py-1.5 text-left capitalize hover:bg-slate-50 dark:hover:bg-slate-800 ${
                      statusFilter === st ? "text-sky-600 font-semibold" : "text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {st === "all" ? "All" : st}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <WarningSettingsTable
          warningTypes={warningTypes}
          onOpenEdit={handleOpenEdit}
          onToggleStatus={toggleStatus}
          onDelete={deleteWarningType}
        />

        <WarningTypeModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          editingItem={editingItem}
          onSave={saveWarningType}
          saving={saving}
          itemCount={rawWarningTypes.length}
        />
      </div>
    </div>
  );
}
