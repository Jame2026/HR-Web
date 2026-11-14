import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EditHiringFormData } from "./types";
import { BranchSiteSelectorCard } from "./BranchSiteSelectorCard";
import { OrgPlacementFields } from "./OrgPlacementFields";

interface EditHiringOrgTabProps {
  formData: EditHiringFormData;
  onChange: (field: keyof EditHiringFormData, value: string) => void;
  cleanBranches: Array<{ id: string; name: string; location: string | null }>;
  currentBranch: { id: string; name: string; location: string | null } | null;
  currentBranchName: string;
  workSites: Array<{ id: string; name: string; description: string | null; branch_id: string | null }>;
  currentSiteSelectValue: string;
  onSelectBranch: (branchId: string) => void;
  onSelectSite: (siteIdOrVal: string) => void;
}

export const EditHiringOrgTab = memo(function EditHiringOrgTab({
  formData,
  onChange,
  cleanBranches,
  currentBranch,
  currentBranchName,
  workSites,
  currentSiteSelectValue,
  onSelectBranch,
  onSelectSite,
}: EditHiringOrgTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/90 via-teal-50/40 to-white border border-emerald-200/80 flex items-start gap-3.5 shadow-2xs">
        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <i className="ri-building-2-line text-lg" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black text-foreground tracking-wide">{$ui("Organizational Placement & Physical Work Station")}</h3>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/60">{$ui("Step 2 of 5")}</span>
          </div>
          <p className="text-[11px] text-foreground font-medium mt-0.5 leading-relaxed">{$ui("Select authoritative Main Branch and Sub-Branch/Work Location directly from database configurations with synchronized codes.")}</p>
        </div>
      </div>

      {/* Part 1 & Part 2: Main Branch and Sub-Branch Selector Card */}
      <BranchSiteSelectorCard
        cleanBranches={cleanBranches}
        currentBranch={currentBranch}
        currentBranchName={currentBranchName}
        workSites={workSites}
        currentSiteSelectValue={currentSiteSelectValue}
        onSelectBranch={onSelectBranch}
        onSelectSite={onSelectSite}
      />

      {/* Organization Placement Fields Grid */}
      <OrgPlacementFields formData={formData} onChange={onChange} />
    </div>
  );
});
