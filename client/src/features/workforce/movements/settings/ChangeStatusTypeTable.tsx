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
      <div className="py-16 text-center text-xs text-slate-400 italic">
        No change status types found matching criteria.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <th className="py-3 px-3 w-14 text-left">No.</th>
            <th className="py-3 px-3">
              <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <span>Name</span>
                <i className="ri-arrow-up-down-line text-xs text-slate-300 dark:text-slate-600" />
              </span>
            </th>
            <th className="py-3 px-3 w-44">
              <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <span>Change Contract</span>
                <i className="ri-arrow-up-down-line text-xs text-slate-300 dark:text-slate-600" />
              </span>
            </th>
            <th className="py-3 px-3 w-28">Status</th>
            <th className="py-3 px-3 w-20 text-right"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {items.map((item, idx) => {
            const isMenuOpen = openActionId === item.id;
            const isActive = item.status === "active";

            return (
              <tr
                key={item.id}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group"
              >
                <td className="py-3.5 px-3 font-semibold text-slate-500 dark:text-slate-400">
                  {idx + 1}
                </td>
                <td className="py-3.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                  <span>{item.name}</span>
                  {item.code && (
                    <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                      {item.code}
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-3">
                  {item.change_contract ? (
                    <span className="inline-block px-2.5 py-0.5 rounded text-white text-[11px] font-medium bg-[#54B4EB] shadow-2xs select-none">
                      Yes
                    </span>
                  ) : null}
                </td>
                <td className="py-3.5 px-3">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-medium ${
                      isActive
                        ? "bg-[#10b981] text-white"
                        : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {isActive ? "Active" : "Inactive"}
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
                      className="flex items-center justify-between w-14 h-7 px-2 border border-sky-400 text-sky-600 dark:text-sky-400 bg-white dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-slate-700 rounded transition-colors text-xs font-medium cursor-pointer shadow-2xs"
                    >
                      <i className="ri-settings-3-line text-xs" />
                      <i className="ri-arrow-down-s-line text-[10px]" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute right-0 top-8 w-44 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-xl py-1 z-50 text-xs text-left animate-in fade-in zoom-in-95">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onEdit(item);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <i className="ri-edit-line text-slate-400" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onToggleContract(item.id);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <i className="ri-file-text-line text-slate-400" />
                          <span>Toggle Contract Flag</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onDelete(item.id, item.name);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 cursor-pointer border-t border-slate-100 dark:border-slate-700"
                        >
                          <i className="ri-delete-bin-line" />
                          <span>Delete</span>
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
