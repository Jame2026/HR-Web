import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo } from "react";
import type { EmployeeAssetBookingItem } from "../../../types";

interface AssetBookingTableProps {
  bookings: EmployeeAssetBookingItem[];
  onAddAsset: () => void;
  onRemoveSelected: (ids: string[]) => void;
}

export const AssetBookingTable = memo(function AssetBookingTable({
  bookings,
  onAddAsset,
  onRemoveSelected,
}: AssetBookingTableProps) {
  const $ui = useAppUiText();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelectAll = () => {
    if (selectedIds.length === bookings.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(bookings.map((b) => b.id));
    }
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleRemove = () => {
    if (selectedIds.length > 0) {
      onRemoveSelected(selectedIds);
      setSelectedIds([]);
    }
  };

  return (
    <div className="space-y-3">
      {/* Top Header & Actions */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("ASSET BOOKING INFO")}</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRemove}
            disabled={selectedIds.length === 0}
            className="px-3 py-1.5 rounded-md border border-rose-300 hover:bg-rose-50 text-rose-600 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <i className="ri-delete-bin-line" />
            <span>{$ui("Remove Asset")}</span>
          </button>
          <button
            type="button"
            onClick={onAddAsset}
            className="px-3 py-1.5 rounded-md border border-primary hover:bg-primary/10 text-primary text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <i className="ri-add-circle-line" />
            <span>{$ui("Add Asset")}</span>
          </button>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="border border-border rounded-md overflow-hidden bg-white">
        <table className="w-full text-xs text-left">
          <thead className="bg-muted border-b border-border text-foreground font-bold">
            <tr>
              <th className="py-2.5 px-3 w-10 text-center">
                <input
                  type="checkbox"
                  checked={bookings.length > 0 && selectedIds.length === bookings.length}
                  onChange={toggleSelectAll}
                  className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
                />
              </th>
              <th className="py-2.5 px-3 w-12 text-center">{$ui("No.")}</th>
              <th className="py-2.5 px-4 w-1/3">{$ui("Asset Model")}</th>
              <th className="py-2.5 px-4">{$ui("Assign Date")}</th>
              <th className="py-2.5 px-4">{$ui("Remark")}</th>
              <th className="py-2.5 px-4 w-28">{$ui("Status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {bookings.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted-foreground font-bold">{$ui("No records found")}</td>
              </tr>
            ) : (
              bookings.map((item, idx) => (
                <tr key={item.id || idx} className="hover:bg-accent">
                  <td className="py-2.5 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleItem(item.id)}
                      className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-center text-muted-foreground font-medium">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-foreground">
                    {item.name}
                  </td>
                  <td className="py-2.5 px-4 text-foreground font-medium">
                    {item.from_date}
                  </td>
                  <td className="py-2.5 px-4 text-foreground">
                    {item.remark || "-"}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {item.status || $ui("Assigned")}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
});
