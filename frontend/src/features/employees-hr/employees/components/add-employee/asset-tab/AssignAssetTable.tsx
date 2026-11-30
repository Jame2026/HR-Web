import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AvailableAssetItem } from "./types";

interface AssignAssetTableProps {
  selectedAssets: AvailableAssetItem[];
  checkedTableIds: string[];
  onToggleSelectAll: () => void;
  onToggleItem: (id: string) => void;
}

export const AssignAssetTable = memo(function AssignAssetTable({
  selectedAssets,
  checkedTableIds,
  onToggleSelectAll,
  onToggleItem,
}: AssignAssetTableProps) {
  const $ui = useAppUiText();
  return (
    <div className="border border-border rounded-md overflow-hidden bg-white">
      <table className="w-full text-xs text-left">
        <thead className="bg-muted border-b border-border text-foreground font-bold">
          <tr>
            <th className="py-2.5 px-3 w-10 text-center">
              <input
                type="checkbox"
                checked={selectedAssets.length > 0 && checkedTableIds.length === selectedAssets.length}
                onChange={onToggleSelectAll}
                className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
              />
            </th>
            <th className="py-2.5 px-3 w-12 text-center">{$ui("No.")}</th>
            <th className="py-2.5 px-3">{$ui("Asset Model")}</th>
            <th className="py-2.5 px-3">{$ui("Asset Category")}</th>
            <th className="py-2.5 px-3 w-28">{$ui("Tag")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {selectedAssets.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-8 text-center text-muted-foreground font-bold">{$ui("No records found")}</td>
            </tr>
          ) : (
            selectedAssets.map((asset, idx) => (
              <tr key={asset.id} className="hover:bg-accent">
                <td className="py-2 px-3 text-center">
                  <input
                    type="checkbox"
                    checked={checkedTableIds.includes(asset.id)}
                    onChange={() => onToggleItem(asset.id)}
                    className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
                  />
                </td>
                <td className="py-2 px-3 text-center text-muted-foreground font-medium">
                  {idx + 1}
                </td>
                <td className="py-2 px-3 font-medium text-foreground">
                  {asset.name}
                </td>
                <td className="py-2 px-3 text-foreground">
                  {asset.category}
                </td>
                <td className="py-2 px-3 text-muted-foreground font-mono">
                  {asset.tag}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
});
