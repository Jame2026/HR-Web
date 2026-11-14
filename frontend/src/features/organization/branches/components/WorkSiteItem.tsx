import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { WorkSite } from "../hooks/useWorkSites";

interface WorkSiteItemProps {
  site: WorkSite;
  canManage: boolean;
  onEdit: (site: WorkSite) => void;
  onSetDefault: (site: WorkSite) => void;
  onDeleteSite: (site: WorkSite) => void;
}

export const WorkSiteItem = memo(function WorkSiteItem({
  site,
  canManage,
  onEdit,
  onSetDefault,
  onDeleteSite,
}: WorkSiteItemProps) {
  const $ui = useAppUiText();
  const startTime = site.work_start_time?.slice(0, 5) || "07:30";
  const endTime = site.work_end_time?.slice(0, 5) || "17:00";

  return (
    <div
      className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
        site.is_default ? "bg-amber-50/50 border-amber-200" : "bg-white border-border hover:border-border shadow-2xs"
      }`}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-foreground text-[13px]">{site.name}</span>
          {site.is_default && (
            <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{$ui("Default Branch Site")}</span>
          )}
          {site.is_four_punch_enabled && (
            <span className="bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-md border border-indigo-200/80 dark:border-indigo-800/60 inline-flex items-center gap-1 shadow-2xs">
              <i className="ri-fingerprint-line text-[11px]" />{$ui("4-Punch Biometric Site")}</span>
          )}
        </div>

        {site.description && (
          <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
            <i className="ri-map-pin-line text-muted-foreground" />
            {site.description}
          </p>
        )}

        <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap pt-0.5">
          <span className="flex items-center gap-1">
            <i className="ri-time-line text-primary" />
            {startTime} – {endTime}
          </span>
          {site.latitude != null && site.longitude != null ? (
            <span className="flex items-center gap-1 text-emerald-600">
              <i className="ri-crosshair-2-line" />
              {$ui(site.latitude.toFixed(4))}, {$ui(site.longitude.toFixed(4))} ({site.geofence_radius_m || 100}m)
            </span>
          ) : (
            <span className="text-muted-foreground italic">{$ui("Inheriting branch GPS")}</span>
          )}
        </div>
      </div>

      {canManage && (
        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          {!site.is_default && (
            <button
              type="button"
              onClick={() => onSetDefault(site)}
              className="px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-accent rounded-lg border border-border cursor-pointer transition-colors"
            >{$ui("Make Default")}</button>
          )}
          <button
            type="button"
            onClick={() => onEdit(site)}
            title={$ui("Edit branch site geofence and schedule")}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-primary hover:bg-blue-50 cursor-pointer transition-colors"
          >
            <i className="ri-edit-line text-sm" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteSite(site)}
            title={$ui("Remove branch site")}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
          >
            <i className="ri-delete-bin-line text-sm" />
          </button>
        </div>
      )}
    </div>
  );
});
