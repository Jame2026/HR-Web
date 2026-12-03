import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";

interface OnboardingPipelineSectionProps {
  onboarding: any[];
  canOnboarding: boolean;
}

export const OnboardingPipelineSection = memo(function OnboardingPipelineSection({
  onboarding,
  canOnboarding,
}: OnboardingPipelineSectionProps) {
  const $ui = useAppUiText();
  if (!canOnboarding) return null;

  return (
    <div className="bg-card border border-border rounded-2xl shadow-2xs p-5 sm:p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-foreground">{$ui("Onboarding Pipeline")}</h2>
        <span className="text-[11px] text-muted-foreground">{onboarding.length}{" "}{$ui("in progress")}</span>
      </div>

      <div className="flex gap-3.5 overflow-x-auto pb-1 scrollbar-hide">
        {onboarding.length > 0 ? (
          onboarding.map((o) => (
            <Link
              to="/onboarding"
              key={o.id}
              className="min-w-[210px] rounded-xl p-4 bg-gradient-to-br from-primary to-primary/80 text-primary-foreground relative overflow-hidden hover:shadow-md transition-shadow shrink-0"
            >
              <span className="absolute top-3 right-3 bg-primary-foreground/20 backdrop-blur text-[10px] font-bold px-2 py-0.5 rounded-full">{$ui("Day")}{o.day_count || 1}
              </span>
              <div className="mt-6">
                <p className="text-sm font-bold">
                  {o.employees?.last_name} {o.employees?.first_name}
                </p>
                <p className="text-[12px] text-primary-foreground/80 mt-0.5">{o.employees?.role || $ui("New Hire")}</p>
                <p className="text-[10px] text-primary-foreground/60 mt-2.5 capitalize">{$ui("Stage:")}{o.stage?.replace("_", " ") || $ui("Welcome")}
                </p>
              </div>
            </Link>
          ))
        ) : (
          <div className="min-w-[210px] rounded-xl p-4 bg-muted border border-border flex flex-col items-center justify-center text-muted-foreground text-center shrink-0">
            <i className="ri-user-add-line text-xl mb-1.5" />
            <p className="text-[12px] font-medium">{$ui("No onboarding in progress")}</p>
          </div>
        )}

        <Link
          to="/onboarding"
          className="min-w-[140px] rounded-xl p-4 bg-muted border-2 border-dashed border-border flex flex-col items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-colors shrink-0"
        >
          <i className="ri-arrow-right-circle-line text-2xl mb-1.5" />
          <span className="text-[12px] font-semibold">{$ui("View All")}</span>
        </Link>
      </div>
    </div>
  );
});
