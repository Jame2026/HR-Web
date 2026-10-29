import { memo, useState, useMemo, useCallback, useRef, useEffect } from "react";
import type { EmployeeRateItemSetting } from "../types";
import { RateItemsTable } from "./rate-items/RateItemsTable";
import { RateItemModal } from "./rate-items/RateItemModal";

interface RateItemsTabProps {
  rateItems: EmployeeRateItemSetting[];
  loading: boolean;
  saving: boolean;
  onSave: (item: Partial<EmployeeRateItemSetting> & { name: string }) => Promise<boolean>;
  onToggleStatus: (id: string, currentStatus: "active" | "inactive") => void;
  onDelete: (id: string) => void;
}

export const RateItemsTab = memo(function RateItemsTab({
  rateItems,
  loading,
  saving,
  onSave,
  onToggleStatus,
  onDelete,
}: RateItemsTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EmployeeRateItemSetting | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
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

  const activeItems = useMemo(() => {
    return rateItems.filter((item) => {
      const matchSearch =
        !search.trim() ||
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.remark || "").toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === "all" || item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [rateItems, search, statusFilter]);

  const handleOpenAdd = useCallback(() => {
    setEditingItem(null);
    setModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((item: EmployeeRateItemSetting) => {
    setEditingItem(item);
    setModalOpen(true);
  }, []);

  const handleDelete = useCallback((id: string, name: string) => {
    if (window.confirm(`Delete rate item "${name}"?`)) {
      onDelete(id);
    }
  }, [onDelete]);

  return (
    <div className="space-y-4 font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
        <h3 className="text-xs font-bold text-[#1976D2] tracking-wider uppercase">
          RATE ITEM INFO
        </h3>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs border border-[#54B4EB] text-[#1976D2] hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer bg-white dark:bg-slate-900"
        >
          <i className="ri-add-circle-line text-sm text-[#2196F3]" />
          <span>Add Rate Item</span>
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
      <RateItemsTable
        items={activeItems}
        loading={loading}
        onEdit={handleOpenEdit}
        onToggleStatus={onToggleStatus}
        onDelete={handleDelete}
      />

      {/* Modal */}
      <RateItemModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingItem={editingItem}
        onSave={onSave}
        saving={saving}
      />
    </div>
  );
});
