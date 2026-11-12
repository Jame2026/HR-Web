import { memo } from "react";
import type { AssetLocation, AssetConditionItem } from "../../types";
import type { SettingsTabType } from "./types";

interface InventorySettingsTableProps {
  items: (AssetLocation | AssetConditionItem)[];
  activeTab: SettingsTabType;
  canManage: boolean;
  onEdit: (item: AssetLocation | AssetConditionItem) => void;
  onDelete: (id: string) => void;
}

export const InventorySettingsTable = memo(function InventorySettingsTable({
  items,
  activeTab,
  canManage,
  onEdit,
  onDelete,
}: InventorySettingsTableProps) {
  const nameColumnTitle = activeTab === "locations" ? "Location Name" : "Condition Name";

  return (
    <div className="overflow-x-auto bg-white border border-slate-200/80 rounded-sm shadow-2xs">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-700">
            <th className="px-4 py-3 w-16 text-slate-700 font-semibold">No.</th>
            <th className="px-4 py-3 text-slate-700 font-semibold">{nameColumnTitle}</th>
            <th className="px-4 py-3 text-slate-700 font-semibold">Remark</th>
            <th className="px-4 py-3 w-28 text-slate-700 font-semibold">Status</th>
            {canManage && <th className="px-4 py-3 w-20 text-right text-slate-700 font-semibold">Action</th>}
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={canManage ? 5 : 4}
                className="py-3 px-4 text-center bg-[#f4f6f9] border-t border-slate-200 text-xs font-bold text-slate-700"
              >
                No records found
              </td>
            </tr>
          ) : (
            items.map((item, index) => (
              <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50/70 transition-colors">
                <td className="px-4 py-3 text-slate-600 font-medium">{index + 1}</td>
                <td className="px-4 py-3 text-slate-900 font-semibold">{item.name}</td>
                <td className="px-4 py-3 text-slate-600">{item.remark || "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      item.status === "Active"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {item.status}
                  </span>
                </td>
                {canManage && (
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="p-1 text-slate-400 hover:text-[#253C7D] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                        title="Edit"
                      >
                        <i className="ri-edit-line text-xs" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                        title="Delete"
                      >
                        <i className="ri-delete-bin-line text-xs" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
});
