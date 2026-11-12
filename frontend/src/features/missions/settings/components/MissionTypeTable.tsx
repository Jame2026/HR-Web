import React from "react";
import type { MissionTypeOption } from "../../types";
import { MissionTypeActionMenu } from "./MissionTypeActionMenu";

interface MissionTypeTableProps {
  types: MissionTypeOption[];
  activeActionId: string | null;
  onToggleAction: (id: string) => void;
  onCloseAction: () => void;
  onEdit: (t: MissionTypeOption) => void;
  onToggleStatus: (t: MissionTypeOption) => void;
  onDelete: (id: string) => void;
}

export const MissionTypeTable: React.FC<MissionTypeTableProps> = ({
  types,
  activeActionId,
  onToggleAction,
  onCloseAction,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-x-auto text-xs bg-white dark:bg-slate-900 shadow-2xs">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800 select-none">
          <tr>
            <th className="py-2.5 px-4 w-12 text-center">No.</th>
            <th className="py-2.5 px-4 w-32">
              <div className="inline-flex items-center gap-1 cursor-pointer">
                <span>Code</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4">
              <div className="inline-flex items-center gap-1 cursor-pointer">
                <span>Mission Type Name</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4">
              <div className="inline-flex items-center gap-1 cursor-pointer">
                <span>Remark</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4 w-28 text-center">
              <div className="inline-flex items-center gap-1 justify-center cursor-pointer">
                <span>Status</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
              </div>
            </th>
            <th className="py-2.5 px-4 w-24 text-right pr-6">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {types.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-12 text-center text-slate-400 font-normal">
                No mission types found
              </td>
            </tr>
          ) : (
            types.map((t, idx) => {
              const isCurrentActive = (t.status || "").toLowerCase() === "active";
              return (
                <tr
                  key={t.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-3 px-4 text-center text-slate-400 font-semibold">
                    {idx + 1}
                  </td>
                  <td className="py-3 px-4 font-mono font-medium text-slate-700 dark:text-slate-200">
                    {t.code || `MT${idx + 1}`}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                    {t.name}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md">
                    {t.remark || t.description || "—"}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold text-white shadow-2xs ${
                        isCurrentActive ? "bg-[#26b5b5]" : "bg-rose-500"
                      }`}
                    >
                      {isCurrentActive ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right pr-6">
                    <MissionTypeActionMenu
                      typeItem={t}
                      isOpen={activeActionId === t.id}
                      onToggle={() => onToggleAction(t.id)}
                      onClose={onCloseAction}
                      onEdit={onEdit}
                      onToggleStatus={onToggleStatus}
                      onDelete={onDelete}
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

