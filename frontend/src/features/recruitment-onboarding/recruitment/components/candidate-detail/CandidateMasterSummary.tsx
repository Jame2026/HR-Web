import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState } from "react";
import type { Candidate } from "../../types";
import { toast } from "@/components/Toast";

interface CandidateMasterSummaryProps {
  candidate: Candidate;
}

export const CandidateMasterSummary = memo(function CandidateMasterSummary({
  candidate,
}: CandidateMasterSummaryProps) {
  const $ui = useAppUiText();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (text: string | null | undefined, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast(appUiText("Copied"), appUiText("{{value0}} copied to clipboard", { value0: (text) }), "info");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-sm bg-primary" />
          <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest">{$ui("Master Profile Summary")}</h3>
        </div>
        {candidate.candidate_code && (
          <span className="text-[11px] font-mono font-bold text-blue-700 bg-blue-50/80 px-2.5 py-0.5 rounded-sm border border-blue-200/70">
            {candidate.candidate_code}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Email */}
        <div className="p-3.5 bg-muted hover:bg-accent rounded-sm border border-border transition-colors group relative">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <i className="ri-mail-line text-muted-foreground" />
              <span>{$ui("Email Address")}</span>
            </span>
            {candidate.email && (
              <button
                type="button"
                onClick={() => handleCopy(candidate.email, "email")}
                className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground text-xs p-0.5 cursor-pointer"
                title={$ui("Copy email")}
              >
                <i className={copiedKey === "email" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
          <p className="text-xs font-bold text-foreground mt-1 select-all truncate">
            {candidate.email || <span className="text-muted-foreground font-normal italic">{$ui("Not provided")}</span>}
          </p>
        </div>

        {/* Phone */}
        <div className="p-3.5 bg-muted hover:bg-accent rounded-sm border border-border transition-colors group relative">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <i className="ri-phone-line text-muted-foreground" />
              <span>{$ui("Phone Number")}</span>
            </span>
            {candidate.phone && (
              <button
                type="button"
                onClick={() => handleCopy(candidate.phone, "phone")}
                className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground text-xs p-0.5 cursor-pointer"
                title={$ui("Copy phone")}
              >
                <i className={copiedKey === "phone" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
          <p className="text-xs font-bold text-foreground mt-1 select-all">
            {candidate.phone || <span className="text-muted-foreground font-normal italic">{$ui("Not provided")}</span>}
          </p>
        </div>

        {/* Location */}
        <div className="p-3.5 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <i className="ri-map-pin-2-line text-muted-foreground" />
            <span>{$ui("Current Location")}</span>
          </span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.location || <span className="text-muted-foreground font-normal italic">{$ui("Not specified")}</span>}
          </p>
        </div>

        {/* Expected Salary */}
        <div className="p-3.5 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <i className="ri-money-dollar-circle-line text-emerald-500" />
            <span>{$ui("Target Compensation")}</span>
          </span>
          <p className="text-xs font-black text-emerald-600 mt-1">
            {candidate.expected_salary ? $ui("${{value0}} / month", { value0: (candidate.expected_salary.toLocaleString()) }) : $ui("Negotiable")}
          </p>
        </div>

        {/* Notice Period */}
        <div className="p-3.5 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <i className="ri-time-line text-muted-foreground" />
            <span>{$ui("Availability / Notice")}</span>
          </span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.notice_period || $ui("Standard (1 Month)")}
          </p>
        </div>

        {/* Sourcing Channel */}
        <div className="p-3.5 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <i className="ri-share-forward-line text-muted-foreground" />
            <span>{$ui("Sourcing Channel")}</span>
          </span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.source || $ui("Direct Application")}
          </p>
        </div>
      </div>
    </div>
  );
});
