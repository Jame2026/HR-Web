import { formatDateTime } from "../formatDateTime";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BinItem } from "../types";
import { getModuleConfig } from "../recycleBinUtils";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { RecycleBinActionMenu } from "./RecycleBinActionMenu";

interface RecycleBinItemRowProps {
  item: BinItem;
  isAdmin: boolean;
  working: boolean;
  selected: boolean;
  onToggleSelect: (item: BinItem) => void;
  onView: (item: BinItem) => void;
  onRestore: (item: BinItem) => void;
  onConfirmDelete: (item: BinItem) => void;
}

export const RecycleBinItemRow = memo(function RecycleBinItemRow({
  item,
  isAdmin,
  working,
  selected,
  onToggleSelect,
  onView,
  onRestore,
  onConfirmDelete,
}: RecycleBinItemRowProps) {
  const $ui = useAppUiText();
  const cfg = getModuleConfig(item.table);
  const deletedDate = formatDateTime(item.deleted_at);

  return (
    <tr className={`transition-colors text-xs ${selected ? "bg-blue-50/50" : "hover:bg-accent"}`}>
      {/* Checkbox */}
      <td className="py-3 px-4 text-center w-10">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect(item)}
          disabled={working}
          className="w-3.5 h-3.5 rounded border-input text-[#0088cc] cursor-pointer"
          aria-label={$ui("Select {{value0}}", { value0: (item.label) })}
        />
      </td>

      {/* Record Title & Detail */}
      <td className="py-3 px-4">
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => onView(item)}
            className="w-fit cursor-pointer text-left font-semibold text-foreground text-[13px] hover:text-[#0088cc] hover:underline"
          >
            {$ui(item.label)}
          </button>
          {item.detail && <span className="text-muted-foreground text-xs">{item.detail}</span>}
        </div>
      </td>

      {/* Module */}
      <td className="py-3 px-4">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-muted text-foreground border border-border">
          <i className={`${cfg?.icon || "ri-folder-line"} text-xs text-muted-foreground`} />
          <span>{cfg?.name || item.table}</span>
        </span>
      </td>

      {/* Deleted When & By */}
      <td className="py-3 px-4 text-foreground">
        <div className="flex flex-col">
          <span className="font-medium text-foreground">{deletedDate}</span>
          {item.deleted_by && (
            <span className="text-[11px] text-muted-foreground truncate max-w-[180px]">{$ui("by")}{isPhoneSyntheticEmail(item.deleted_by) ? syntheticEmailToPhone(item.deleted_by) : item.deleted_by}
            </span>
          )}
        </div>
      </td>

      {/* Row Action Menu */}
      <td className="py-3 px-4 text-right w-24">
        <RecycleBinActionMenu
          item={item}
          isAdmin={isAdmin}
          working={working}
          onView={onView}
          onRestore={onRestore}
          onConfirmDelete={onConfirmDelete}
        />
      </td>
    </tr>
  );
});
