import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { ITAsset } from "../../types";
import { ASSET_TYPE_CONFIG, ASSET_STATUS_CONFIG } from "../../constants";
import { initials } from "../../itUtils";

interface AssetCardProps {
  asset: ITAsset;
  canManage: boolean;
  onEdit: (asset: ITAsset) => void;
  onDelete: (asset: ITAsset) => void;
}

export const AssetCard = memo(function AssetCard({
  asset,
  canManage,
  onEdit,
  onDelete,
}: AssetCardProps) {
  const $ui = useAppUiText();
  const typeCfg = ASSET_TYPE_CONFIG[asset.type] || ASSET_TYPE_CONFIG.Other;
  const statusCfg = ASSET_STATUS_CONFIG[asset.status] || ASSET_STATUS_CONFIG.active;

  return (
    <div className="bg-white rounded-3xl border border-border p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-base shrink-0 ${typeCfg.bg} ${typeCfg.color}`}>
              <i className={typeCfg.icon} />
            </div>
            <div className="min-w-0">
              <h4 className="font-extrabold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                {asset.name}
              </h4>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider font-mono">
                {asset.asset_tag}
              </p>
            </div>
          </div>

          <span
            className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase border shrink-0 flex items-center gap-1 ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
            {$ui(statusCfg.label)}
          </span>
        </div>

        {/* Assigned Holder / Branch Location */}
        <div className="p-3 bg-muted rounded-2xl space-y-1.5 text-xs mb-3">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-[11px]">{$ui("Assigned To:")}</span>
            {asset.employees ? (
              <Link
                to={`/employees/${asset.employees.id}`}
                className="font-bold text-foreground hover:text-primary flex items-center gap-1.5 truncate max-w-[150px]"
              >
                <div className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[9px] font-bold flex items-center justify-center shrink-0">
                  {$ui(initials(asset.employees.first_name, asset.employees.last_name))}
                </div>
                <span className="truncate">{asset.employees.last_name} {asset.employees.first_name}</span>
              </Link>
            ) : (
              <span className="text-muted-foreground font-semibold italic">{$ui("Unassigned (Pool)")}</span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-[11px]">{$ui("Location:")}</span>
            <span className="font-bold text-foreground truncate max-w-[150px]">
              {asset.branches?.name || $ui("General Headquarters")}
            </span>
          </div>

          {asset.serial_number && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-[11px]">{$ui("Serial:")}</span>
              <span className="font-mono text-foreground text-[11px] truncate max-w-[150px]">
                {asset.serial_number}
              </span>
            </div>
          )}
        </div>
      </div>

      {canManage && (
        <div className="pt-3 border-t border-border flex items-center justify-end gap-1">
          <button
            onClick={() => onEdit(asset)}
            className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
            title={$ui("Edit Asset")}
          >
            <i className="ri-edit-line text-sm" />
          </button>
          <button
            onClick={() => onDelete(asset)}
            className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            title={$ui("Delete Asset")}
          >
            <i className="ri-delete-bin-line text-sm" />
          </button>
        </div>
      )}
    </div>
  );
});
