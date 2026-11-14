import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect } from "react";
import type { ChangeStatusTypeItem } from "./types";

interface ChangeStatusTypeTableProps {
  items: ChangeStatusTypeItem[];
  onEdit: (item: ChangeStatusTypeItem) => void;
  onToggleContract: (id: string) => void;
  onDelete: (id: string, name: string) => void;
}

export function ChangeStatusTypeTable({
  items,
  onEdit,
  onToggleContract,
  onDelete,
}: ChangeStatusTypeTableProps) {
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

  if (items.length === 0) {
    return (
      <div className="py-16 text-center text-xs text-muted-foreground italic">{$ui("No change status types found matching criteria.")}</div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-border text-[11px] font-bold text-muted-foreground">
            <th className="py-3 px-3 w-14 text-left">{$ui("No.")}</th>
            <th className="py-3 px-3">
              <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <span>{$ui("Name")}</span>
                <i className="ri-arrow-up-down-line text-xs text-slate-300 dark:text-foreground" />
              </span>
            </th>
            <th className="py-3 px-3 w-44">
              <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <span>{$ui("Change Contract")}</span>
                <i className="ri-arrow-up-down-line text-xs text-slate-300 dark:text-foreground" />
              </span>
            </th>
            <th className="py-3 px-3 w-28">{$ui("Status")}</th>
            <th className="py-3 px-3 w-20 text-right"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item, idx) => {
            const isMenuOpen = openActionId === item.id;
            const isActive = item.status === "active";

            return (
              <tr
                key={item.id}
                className="hover:bg-accent transition-colors group"
              >
                <td className="py-3.5 px-3 font-semibold text-muted-foreground">
                  {idx + 1}
                </td>
                <td className="py-3.5 px-3 font-medium text-foreground">
                  <span>{item.name}</span>
                  {item.code && (
                    <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground border border-border">
                      {item.code}
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-3">
                  {item.change_contract ? (
                    <span className="inline-block px-2.5 py-0.5 rounded text-white text-[11px] font-medium bg-[#54B4EB] shadow-2xs select-none">{$ui("Yes")}</span>
                  ) : null}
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
                  <div
                    className="relative inline-block text-left"
                    ref={isMenuOpen ? actionMenuRef : undefined}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenActionId(isMenuOpen ? null : item.id)}
                      className="flex items-center justify-between w-14 h-7 px-2 border border-sky-400 text-sky-600 dark:text-sky-400 bg-white hover:bg-sky-50 dark:hover:bg-slate-700 rounded transition-colors text-xs font-medium cursor-pointer shadow-2xs"
                    >
                      <i className="ri-settings-3-line text-xs" />
                      <i className="ri-arrow-down-s-line text-[10px]" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute right-0 top-8 w-44 rounded-lg bg-white border border-border shadow-xl py-1 z-50 text-xs text-left animate-in fade-in zoom-in-95">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onEdit(item);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-accent text-foreground cursor-pointer"
                        >
                          <i className="ri-edit-line text-muted-foreground" />
                          <span>{$ui("Edit")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onToggleContract(item.id);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-accent text-foreground cursor-pointer"
                        >
                          <i className="ri-file-text-line text-muted-foreground" />
                          <span>{$ui("Toggle Contract Flag")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onDelete(item.id, item.name);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 cursor-pointer border-t border-border"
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
}
