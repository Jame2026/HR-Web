import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface BranchSiteSelectorCardProps {
  cleanBranches: Array<{ id: string; name: string; location: string | null }>;
  currentBranch: { id: string; name: string; location: string | null } | null;
  currentBranchName: string;
  workSites: Array<{ id: string; name: string; description: string | null; branch_id: string | null }>;
  currentSiteSelectValue: string;
  onSelectBranch: (branchId: string) => void;
  onSelectSite: (siteIdOrVal: string) => void;
}

export const BranchSiteSelectorCard: React.FC<BranchSiteSelectorCardProps> = ({
  cleanBranches,
  currentBranch,
  currentBranchName,
  workSites,
  currentSiteSelectValue,
  onSelectBranch,
  onSelectSite,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="p-4 bg-gradient-to-r from-slate-50 via-indigo-50/20 to-slate-50 border border-border rounded-2xl shadow-2xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-xs">
            <i className="ri-map-pin-2-fill text-xs" />
          </span>
          <h4 className="text-xs font-bold text-foreground">{$ui("Branch & Physical Site Stationing")}</h4>
        </div>
        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200/60">{$ui("HR Selectable")}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Part 1: Main Branch */}
        <div>
          <label className="block text-xs font-bold text-foreground mb-1">{$ui("Part 1: Main Branch *")}</label>
          <select
            required
            value={currentBranch?.id || ""}
            onChange={(e) => onSelectBranch(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary bg-white cursor-pointer shadow-2xs"
          >
            <option value="">{$ui("Select Main Branch")}</option>
            {cleanBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        {/* Part 2: Sub-Branch / Location */}
        <div>
          <label className="block text-xs font-bold text-foreground mb-1">{$ui("Part 2: Sub-Branch / Work Location")}</label>
          {workSites.length > 0 ? (
            <select
              value={currentSiteSelectValue}
              onChange={(e) => onSelectSite(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-emerald-300 bg-emerald-50/20 rounded-xl text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer shadow-2xs"
            >
              <option value="">{$ui("Main Office (")}{currentBranchName})</option>
              {workSites.map((site) => (
                <option key={site.id} value={site.id}>
                  📍 {site.name}{$ui("(Sub-Branch)")}</option>
              ))}
            </select>
          ) : (
            <div className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-muted-foreground font-medium flex items-center justify-between">
              <span>{$ui("Main Office (")}{currentBranchName})</span>
              <span className="text-[10px] text-muted-foreground">{$ui("No sub-branches")}</span>
            </div>
          )}
          <p className="text-[10px] text-muted-foreground mt-1">
            {workSites.length > 0
              ? $ui("Select specific sub-branch/site (e.g. KampongThom) or keep as Main Office.")
              : $ui("This branch operates only at its main office location.")}
          </p>
        </div>
      </div>
    </div>
  );
};
