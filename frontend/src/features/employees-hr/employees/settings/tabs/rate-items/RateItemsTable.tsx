import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect } from "react";
import type { EmployeeRateItemSetting } from "../../types";

interface RateItemsTableProps {
  items: EmployeeRateItemSetting[];
  loading: boolean;
  onEdit: (item: EmployeeRateItemSetting) => void;
  onToggleStatus: (id: string, currentStatus: "active" | "inactive") => void;
  onDelete: (id: string, name: string) => void;
}

export function RateItemsTable({
  items,
  loading,
  onEdit,
  onToggleStatus,
  onDelete,
}: RateItemsTableProps) {
  const $ui = useAppUiText();
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setOpenActionId(null);
      }
    };
    if (openActionId) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openActionId]);

  if (loading && items.length === 0) {
    return (
      <div className="py-16 text-center text-xs text-muted-foreground">
        <i className="ri-loader-4-line animate-spin text-2xl text-[#1976D2] mb-2 block mx-auto" />{$ui("Loading rate items...")}</div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-16 text-center text-xs text-muted-foreground italic">{$ui("No rate items found matching criteria.")}</div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-border text-foreground font-semibold bg-muted">
            <th className="py-2.5 px-3 w-12">{$ui("No.")}</th>
            <th className="py-2.5 px-3 w-48">{$ui("Rate Item Name")}</th>
            <th className="py-2.5 px-3">{$ui("Remark")}</th>
            <th className="py-2.5 px-3 w-28">{$ui("Status")}</th>
            <th className="py-2.5 px-3 w-20 text-right">{$ui("Actions")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item, idx) => (
            <tr
              key={item.id}
              className="hover:bg-accent transition-colors"
            >
              <td className="py-2.5 px-3 text-foreground">
                {idx + 1}
              </td>
              <td className="py-2.5 px-3 font-normal text-foreground">
                {item.name}
              </td>
              <td className="py-2.5 px-3 text-foreground">
                {item.remark || "—"}
              </td>
              <td className="py-2.5 px-3">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded text-white text-[11px] font-normal shadow-2xs select-none ${
                    item.status === "active" ? "bg-[#20c997]" : "bg-slate-400"
                  }`}
                >
                  {item.status === "active" ? $ui("Active") : $ui("Inactive")}
                </span>
              </td>
              <td className="py-2.5 px-3 text-right">
                <div
                  className="relative inline-flex"
                  ref={openActionId === item.id ? actionMenuRef : undefined}
                >
                  <button
                    type="button"
                    onClick={() => setOpenActionId(openActionId === item.id ? null : item.id)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs transition-colors cursor-pointer ${
                      openActionId === item.id
                        ? "bg-[#2196F3] text-white border border-[#2196F3]"
                        : "border border-[#2196F3] text-[#2196F3] hover:bg-blue-50 dark:hover:bg-slate-800 bg-white"
                    }`}
                  >
                    <i className="ri-settings-3-fill text-xs" />
                    <i className="ri-arrow-down-s-line text-xs" />
                  </button>

                  {openActionId === item.id && (
                    <div className="absolute right-0 top-full mt-1 z-40 w-44 rounded-lg bg-white border border-border shadow-xl py-1 text-xs text-left animate-in fade-in zoom-in-95 font-sans">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionId(null);
                          onEdit(item);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-accent text-foreground cursor-pointer"
                      >
                        <i className="ri-edit-line text-muted-foreground" />
                        <span>{$ui("Edit this item")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionId(null);
                          onToggleStatus(item.id, item.status);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-accent text-foreground cursor-pointer"
                      >
                        <i className="ri-toggle-line text-muted-foreground" />
                        <span>{$ui("Set to")}{" "}{item.status === "active" ? $ui("Inactive") : $ui("Active")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionId(null);
                          onDelete(item.id, item.name);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 cursor-pointer border-t border-border"
                      >
                        <i className="ri-delete-bin-line" />
                        <span>{$ui("Delete this item")}</span>
                      </button>
                    </div>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

