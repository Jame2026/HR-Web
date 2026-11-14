import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../types";

interface OrgStructureCardGridProps {
  candidate: Candidate;
}

export const OrgStructureCardGrid = memo(function OrgStructureCardGrid({
  candidate,
}: OrgStructureCardGridProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3 pt-4 border-t border-border">
      <div className="flex items-center gap-2">
        <i className="ri-building-line text-indigo-600 text-sm" />
        <h4 className="text-xs font-black text-foreground uppercase tracking-wider">{$ui("2. Organizational Structure & Physical Site Workplace")}</h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Code BU */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Code BU")}</span>
          <p className="text-xs font-mono font-bold text-foreground mt-1">
            {candidate.code_bu || <span className="text-muted-foreground font-normal italic font-sans">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* BU Full Name */}
        <div className="p-3 bg-muted rounded-sm border border-border sm:col-span-2">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("BU Full Name")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.bu_full_name || candidate.business_unit || (
              <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>
            )}
          </p>
        </div>

        {/* Handle BU */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Handle BU")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.handle_bu || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* Division */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Division")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.division || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* Department */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Department")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.department || candidate.job_postings?.department || (
              <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>
            )}
          </p>
        </div>

        {/* Position */}
        <div className="p-3 bg-muted rounded-sm border border-border sm:col-span-2">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Position")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.position || candidate.job_title || candidate.job_postings?.title || (
              <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>
            )}
          </p>
        </div>

        {/* Site (Physical Workplace Station) */}
        <div className="p-3.5 bg-indigo-50/80 rounded-sm border border-indigo-200/80 sm:col-span-2 lg:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
              <i className="ri-building-4-line text-indigo-600" />
              <span>{$ui("Site (Physical Workplace)")}</span>
            </span>
            <span className="text-[10px] font-bold text-indigo-600 bg-indigo-100/70 px-2 py-0.2 rounded-md">{$ui("Stationed Workplace")}</span>
          </div>
          <p className="text-xs font-extrabold text-indigo-950 mt-1">
            {candidate.site || <span className="text-muted-foreground font-normal italic font-sans">{$ui("No physical site assigned")}</span>}
          </p>
          <p className="text-[10px] text-indigo-600/80 font-medium mt-0.5">{$ui("Specific branch, office building, or project location where employee is stationed.")}</p>
        </div>

        {/* Working Location */}
        <div className="p-3.5 bg-muted rounded-sm border border-border sm:col-span-2 lg:col-span-2">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Working Location (City / Region)")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.working_location || candidate.location || (
              <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
});
