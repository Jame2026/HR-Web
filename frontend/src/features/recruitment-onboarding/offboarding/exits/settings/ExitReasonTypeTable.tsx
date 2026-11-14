import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import type { ExitReasonTypeSetting } from "./types";

interface ExitReasonTypeTableProps {
  items: ExitReasonTypeSetting[];
  loading: boolean;
  onEdit: (item: ExitReasonTypeSetting) => void;
  onToggleStatus: (item: ExitReasonTypeSetting) => void;
  onDelete: (id: string) => void;
}

export const ExitReasonTypeTable = memo(function ExitReasonTypeTable({
  items,
  loading,
  onEdit,
  onToggleStatus,
  onDelete,
}: ExitReasonTypeTableProps) {
  const $ui = useAppUiText();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (loading) {
    return (
      <div className="py-16 text-center text-muted-foreground">
        <div className="w-5 h-5 border-2 border-[#0284c7] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <span className="text-xs font-medium">{$ui("Loading reason types...")}</span>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-16 text-center">
        <div className="w-12 h-12 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center mx-auto mb-3">
          <i className="ri-feedback-line text-2xl" />
        </div>
        <p className="text-xs font-bold text-foreground">{$ui("No reason types found")}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Click + Add Reason Type to create one")}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-border text-[11px] font-bold text-muted-foreground">
            <th className="py-3 px-3 w-16 text-left">{$ui("No.")}</th>
            <th className="py-3 px-3">
              <span className="inline-flex items-center gap-1.5 cursor-pointer">
                <span>{$ui("Name")}</span>
                <i className="ri-arrow-up-down-line text-xs text-slate-300 dark:text-foreground" />
              </span>
            </th>
            <th className="py-3 px-3">{$ui("Remark")}</th>
            <th className="py-3 px-3 w-28">{$ui("Status")}</th>
            <th className="py-3 px-3 w-20 text-right"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-xs">
          {items.map((item, index) => {
            const isMenuOpen = openMenuId === item.id;
            const isActive = item.status === "active";

            return (
              <tr
                key={item.id}
                className="hover:bg-accent transition-colors group"
              >
                <td className="py-3.5 px-3 font-semibold text-muted-foreground">
                  {index + 1}
                </td>
                <td className="py-3.5 px-3 font-medium text-foreground">
                  <span>{item.name}</span>
                  {item.code && (
                    <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground border border-border">
                      {item.code}
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-3 text-muted-foreground text-xs max-w-xs truncate">
                  {item.remark || ""}
                </td>
                <td className="py-3.5 px-3">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-medium ${
                      isActive
                        ? "bg-[#10b981] text-white"
                        : "bg-slate-200 text-foreground dark:bg-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {isActive ? $ui("Active") : $ui("Inactive")}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right relative">
                  <div className="relative inline-block text-left" ref={isMenuOpen ? menuRef : null}>
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(isMenuOpen ? null : item.id)}
                      className="flex items-center justify-between w-14 h-7 px-2 border border-sky-400 text-sky-600 dark:text-sky-400 bg-white hover:bg-sky-50 dark:hover:bg-slate-700 rounded transition-colors text-xs font-medium cursor-pointer shadow-2xs"
                    >
                      <i className="ri-settings-3-line text-xs" />
                      <i className="ri-arrow-down-s-line text-[10px]" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute right-0 top-8 w-36 rounded-lg bg-white border border-border shadow-xl py-1 z-50 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onEdit(item);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-accent flex items-center gap-2 cursor-pointer text-foreground"
                        >
                          <i className="ri-edit-line text-muted-foreground" />
                          <span>{$ui("Edit")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onToggleStatus(item);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-accent flex items-center gap-2 cursor-pointer text-foreground"
                        >
                          <i className={isActive ? "ri-toggle-line text-emerald-500" : "ri-toggle-fill text-muted-foreground"} />
                          <span>{isActive ? $ui("Set Inactive") : $ui("Set Active")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onDelete(item.id);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 flex items-center gap-2 cursor-pointer border-t border-border"
                        >
                          <i className="ri-delete-bin-line" />
                          <span>{$ui("Delete")}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
