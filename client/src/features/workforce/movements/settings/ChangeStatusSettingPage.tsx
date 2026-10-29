import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useChangeStatusTypes } from "./useChangeStatusTypes";
import { ChangeStatusTypeTable } from "./ChangeStatusTypeTable";
import { ChangeStatusTypeModal } from "./ChangeStatusTypeModal";
import type { ChangeStatusTypeItem } from "./types";

export default function ChangeStatusSettingPage() {
  const {
    items,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    saving,
    saveItem,
    toggleContract,
    deleteItem,
  } = useChangeStatusTypes();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ChangeStatusTypeItem | null>(null);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setShowStatusMenu(false);
      }
    };
    if (showStatusMenu) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showStatusMenu]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item: ChangeStatusTypeItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-4 font-sans">
      {/* Header */}
      <div className="flex items-center justify-between pb-1">
        <h1 className="text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight">
          Change Status Setting
        </h1>
        <Link
          to="/change-statuses"
          className="flex items-center gap-1.5 px-3 py-1 bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded transition-colors shadow-2xs cursor-pointer"
        >
          <i className="ri-arrow-left-line text-xs" />
          <span>Back</span>
        </Link>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-slate-800">
        <nav className="flex space-x-6 text-xs">
          <button
            type="button"
            className="pb-2.5 font-medium border-b-2 border-[#1976D2] text-slate-900 dark:text-white font-semibold cursor-pointer"
          >
            Change Status Type
          </button>
        </nav>
      </div>

      {/* Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-slate-800 p-6 sm:p-8 space-y-4">
        {/* Section Header */}
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
          <h3 className="text-xs font-bold text-[#1976D2] tracking-wider uppercase">
            CHANGE STATUS TYPE INFO
          </h3>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs border border-[#54B4EB] text-[#1976D2] hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer bg-white dark:bg-slate-900"
          >
            <i className="ri-add-circle-line text-sm text-[#2196F3]" />
            <span>Add Change Status Type</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="px-3 py-1.5 text-xs border border-gray-300 dark:border-slate-700 rounded-l bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:border-[#2196F3] w-48 sm:w-60"
            />
            <button
              type="button"
              className="bg-[#2196F3] hover:bg-[#1976D2] text-white px-3 py-1.5 rounded-r text-xs flex items-center justify-center transition-colors cursor-pointer"
            >
              <i className="ri-search-line" />
            </button>
          </div>

          <div className="relative" ref={statusRef}>
            <button
              type="button"
              onClick={() => setShowStatusMenu(!showStatusMenu)}
              className="px-3.5 py-1 text-xs rounded-full border border-sky-400 text-sky-600 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer bg-white dark:bg-slate-900"
            >
              <span>
                {statusFilter === "all" ? "Status" : statusFilter === "active" ? "Active" : "Inactive"}
              </span>
              <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showStatusMenu && (
              <div className="absolute right-0 top-full mt-1 z-30 w-28 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-lg py-1 text-xs">
                {(["all", "active", "inactive"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setShowStatusMenu(false);
                    }}
                    className={`flex w-full px-3 py-1.5 text-left capitalize hover:bg-gray-50 dark:hover:bg-slate-800 ${
                      statusFilter === st ? "text-[#1976D2] font-semibold" : "text-gray-700 dark:text-slate-300"
                    }`}
                  >
                    {st === "all" ? "All" : st}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Table */}
        <ChangeStatusTypeTable
          items={items}
          onEdit={handleOpenEdit}
          onToggleContract={toggleContract}
          onDelete={deleteItem}
        />

        {/* Modal */}
        <ChangeStatusTypeModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          editingItem={editingItem}
          onSave={saveItem}
          saving={saving}
        />
      </div>
    </div>
  );
}

