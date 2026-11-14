import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../types";

interface PersonalIdentityCardGridProps {
  candidate: Candidate;
  copiedField: string | null;
  onCopy: (text: string | null | undefined, label: string) => void;
}

export const PersonalIdentityCardGrid = memo(function PersonalIdentityCardGrid({
  candidate,
  copiedField,
  onCopy,
}: PersonalIdentityCardGridProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <i className="ri-user-smile-line text-blue-600 text-sm" />
        <h4 className="text-xs font-black text-foreground uppercase tracking-wider">{$ui("1. Personal & Legal Identification")}</h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Candidate ID */}
        <div className="p-3 bg-muted rounded-sm border border-border group relative">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("ID (Candidate Code)")}</span>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs font-mono font-bold text-blue-700">
              {candidate.candidate_code || candidate.id}
            </span>
            <button
              type="button"
              onClick={() => onCopy(candidate.candidate_code || candidate.id, "Candidate ID")}
              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
              title={$ui("Copy ID")}
            >
              <i className={copiedField === "Candidate ID" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
            </button>
          </div>
        </div>

        {/* Full Name */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Full Name (English)")}</span>
          <p className="text-xs font-black text-foreground mt-1">
            {candidate.full_name}
          </p>
        </div>

        {/* Khmer Name */}
        <div className="p-3 bg-blue-50/40 rounded-sm border border-blue-100/70">
          <span className="text-[10px] font-extrabold text-blue-600 uppercase tracking-wider block">{$ui("KH Name (Khmer Script)")}</span>
          <p className="text-xs font-black text-blue-950 mt-1 font-khmer">
            {candidate.kh_name || <span className="text-muted-foreground font-normal italic font-sans">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* Gender */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Gender")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.gender || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* Date of Birth */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Date of Birth")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.date_of_birth || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* Marital Status */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Marital Status")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.marital_status || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* National ID Number */}
        <div className="p-3 bg-muted rounded-sm border border-border group relative sm:col-span-2 lg:col-span-3">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("National ID Number (Khmer ID / Passport)")}</span>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs font-mono font-bold text-foreground">
              {candidate.national_id_number || (
                <span className="text-muted-foreground font-normal italic font-sans">{$ui("Not recorded")}</span>
              )}
            </span>
            {candidate.national_id_number && (
              <button
                type="button"
                onClick={() => onCopy(candidate.national_id_number, "National ID")}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                title={$ui("Copy National ID")}
              >
                <i className={copiedField === "National ID" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
