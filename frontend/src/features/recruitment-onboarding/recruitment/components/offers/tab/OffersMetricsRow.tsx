import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

export interface OfferMetrics {
  total: number;
  inReview: number;
  readyToIssue: number;
  issued: number;
  accepted: number;
  rejected: number;
}

interface OffersMetricsRowProps {
  metrics: OfferMetrics;
}

export const OffersMetricsRow = memo(function OffersMetricsRow({ metrics }: OffersMetricsRowProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      <div className="p-4 bg-white rounded-2xl border border-border shadow-2xs">
        <span className="text-[10px] font-extrabold uppercase text-muted-foreground tracking-wider block">{$ui("Total Offers")}</span>
        <span className="text-2xl font-black text-foreground mt-1 block">{metrics.total}</span>
        <span className="text-[11px] text-muted-foreground font-medium">{$ui("Recorded in system")}</span>
      </div>

      <div className="p-4 bg-white rounded-2xl border border-amber-200/80 shadow-2xs">
        <span className="text-[10px] font-extrabold uppercase text-amber-600 tracking-wider block">{$ui("In Approval")}</span>
        <span className="text-2xl font-black text-amber-700 mt-1 block">{metrics.inReview}</span>
        <span className="text-[11px] text-amber-600 font-medium">{$ui("Steps 1–5 in review")}</span>
      </div>

      <div className="p-4 bg-white rounded-2xl border border-blue-200/80 shadow-2xs">
        <span className="text-[10px] font-extrabold uppercase text-blue-600 tracking-wider block">{$ui("Ready to Issue")}</span>
        <span className="text-2xl font-black text-primary mt-1 block">{metrics.readyToIssue}</span>
        <span className="text-[11px] text-blue-600 font-medium">{$ui("Authorized by Mgmt")}</span>
      </div>

      <div className="p-4 bg-white rounded-2xl border border-sky-200/80 shadow-2xs">
        <span className="text-[10px] font-extrabold uppercase text-sky-600 tracking-wider block">{$ui("Issued / Pending")}</span>
        <span className="text-2xl font-black text-sky-700 mt-1 block">{metrics.issued}</span>
        <span className="text-[11px] text-sky-600 font-medium">{$ui("Awaiting response")}</span>
      </div>

      <div className="p-4 bg-white rounded-2xl border border-teal-200/80 shadow-2xs">
        <span className="text-[10px] font-extrabold uppercase text-teal-600 tracking-wider block">{$ui("Accepted")}</span>
        <span className="text-2xl font-black text-teal-700 mt-1 block">{metrics.accepted}</span>
        <span className="text-[11px] text-teal-600 font-medium">{$ui("Ready for onboarding")}</span>
      </div>

      <div className="p-4 bg-white rounded-2xl border border-border shadow-2xs">
        <span className="text-[10px] font-extrabold uppercase text-rose-500 tracking-wider block">{$ui("Declined")}</span>
        <span className="text-2xl font-black text-rose-700 mt-1 block">{metrics.rejected}</span>
        <span className="text-[11px] text-muted-foreground font-medium">{$ui("Offer declined")}</span>
      </div>
    </div>
  );
});
