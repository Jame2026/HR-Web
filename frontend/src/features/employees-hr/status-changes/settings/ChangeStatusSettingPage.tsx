import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useChangeStatusTypes } from "./useChangeStatusTypes";
import { ChangeStatusTypeTable } from "./ChangeStatusTypeTable";
import { ChangeStatusTypeModal } from "./ChangeStatusTypeModal";
import type { ChangeStatusTypeItem } from "./types";
import { usePermissions } from "@/features/auth";

export default function ChangeStatusSettingPage() {
  const $ui = useAppUiText();
  const { isAdmin, isSuperAdmin, loading: permsLoading } = usePermissions();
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

  if (!permsLoading && !isAdmin && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-3 sm:p-4 lg:p-5 font-sans">
        <div className="p-6 bg-white border border-border rounded-2xl max-w-md mx-auto text-center space-y-3 shadow-sm">
          <i className="ri-shield-keyhole-line text-3xl text-rose-500" />
          <h3 className="text-base font-bold text-foreground">{$ui("Permission Denied")}</h3>
          <p className="text-xs text-muted-foreground">{$ui("Only Administrators have permission to view or modify change status settings.")}</p>
          <Link to="/change-statuses" className="inline-block px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded cursor-pointer">{$ui("Back to Change Status")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-3 sm:p-4 lg:p-5 w-full space-y-4 font-sans">
      <div className="flex items-center justify-between pb-1">
        <h1 className="text-xl font-normal text-foreground tracking-tight">{$ui("Change Status Setting")}</h1>
        <Link
          to="/change-statuses"
          className="flex items-center gap-1.5 px-3 py-1 bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-medium rounded transition-colors shadow-2xs cursor-pointer"
        >
          <i className="ri-arrow-left-line text-xs" />
          <span>{$ui("Back")}</span>
        </Link>
      </div>

      <div className="border-b border-border">
        <nav className="flex space-x-6 text-xs">
          <button
            type="button"
            className="pb-2.5 font-semibold border-b-2 border-sky-600 text-sky-600 dark:text-sky-400 cursor-pointer"
          >{$ui("Change Status Type")}</button>
        </nav>
      </div>

      <div className="bg-white rounded-xl border border-border p-4 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between pb-1">
          <h3 className="text-xs font-bold text-[#0284c7] tracking-wider uppercase">{$ui("CHANGE STATUS TYPE INFO")}</h3>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer bg-white font-semibold"
          >
            <i className="ri-add-circle-line text-xs" />
            <span>{$ui("Add Change Status Type")}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={$ui("Search...")}
              className="px-3 py-1.5 text-xs border border-border rounded-l bg-white text-foreground focus:outline-none focus:border-sky-500 w-48 sm:w-60"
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
              className="px-3.5 py-1 text-xs rounded-full border border-sky-400 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer bg-white font-medium"
            >
              <span>
                {statusFilter === "all" ? $ui("Status") : statusFilter === "active" ? $ui("Active") : $ui("Inactive")}
              </span>
              <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showStatusMenu && (
              <div className="absolute right-0 top-full mt-1 z-30 w-28 bg-white border border-border rounded-lg shadow-lg py-1 text-xs">
                {(["all", "active", "inactive"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setShowStatusMenu(false);
                    }}
                    className={`flex w-full px-3 py-1.5 text-left capitalize hover:bg-accent ${
                      statusFilter === st ? "text-sky-600 font-semibold" : "text-foreground"
                    }`}
                  >
                    {st === "all" ? $ui("All") : st}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <ChangeStatusTypeTable
          items={items}
          onEdit={handleOpenEdit}
          onToggleContract={toggleContract}
          onDelete={deleteItem}
        />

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
