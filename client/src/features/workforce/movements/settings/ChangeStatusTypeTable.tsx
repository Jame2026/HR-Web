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
          <tr className="border-b border-gray-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold bg-gray-50/50 dark:bg-slate-800/40">
            <th className="py-2.5 px-3 w-12">No.</th>
            <th className="py-2.5 px-3">
              <div className="flex items-center gap-1.5 cursor-pointer select-none">
                <span>Name</span>
                <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
              </div>
            </th>
            <th className="py-2.5 px-3 w-44">
              <div className="flex items-center gap-1.5 cursor-pointer select-none">
                <span>Change Contract</span>
                <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
              </div>
            </th>
            <th className="py-2.5 px-3 w-20 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
          {items.map((item, idx) => (
            <tr
              key={item.id}
              className="hover:bg-gray-50/50 dark:hover:bg-slate-800/30 transition-colors"
            >
              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                {idx + 1}
              </td>
              <td className="py-2.5 px-3 font-normal text-slate-800 dark:text-slate-100">
                {item.name}
              </td>
              <td className="py-2.5 px-3">
                {item.change_contract ? (
                  <span className="inline-block px-2.5 py-0.5 rounded text-white text-[11px] font-medium bg-[#54B4EB] shadow-2xs select-none">
                    Yes
                  </span>
                ) : null}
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
                        : "border border-[#2196F3] text-[#2196F3] hover:bg-blue-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900"
                    }`}
                  >
                    <i className="ri-settings-3-fill text-xs" />
                    <i className="ri-arrow-down-s-line text-xs" />
                  </button>

                  {openActionId === item.id && (
                    <div className="absolute right-0 top-full mt-1 z-40 w-44 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1 text-xs text-left animate-in fade-in zoom-in-95 font-sans">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionId(null);
                          onEdit(item);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <i className="ri-edit-line text-slate-500" />
                        <span>Edit this type</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionId(null);
                          onToggleContract(item.id);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <i className="ri-file-text-line text-slate-500" />
                        <span>Toggle Contract Flag</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionId(null);
                          onDelete(item.id, item.name);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 cursor-pointer border-t border-gray-100 dark:border-slate-800"
                      >
                        <i className="ri-delete-bin-line" />
                        <span>Delete this type</span>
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

