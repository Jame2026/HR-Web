import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

export interface OfferStepItem {
  id: number;
  key: string;
  name: string;
  subtitle: string;
  icon: string;
  isDone: boolean;
  isCurrent: boolean;
  details?: string | null;
}

interface OfferTimelineStepGridProps {
  steps: OfferStepItem[];
}

export const OfferTimelineStepGrid = memo(function OfferTimelineStepGrid({
  steps,
}: OfferTimelineStepGridProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5 relative">
      {steps.map((step) => {
        return (
          <div
            key={step.key}
            className={`relative p-3 rounded-sm border transition-all flex flex-col justify-between ${
              step.isCurrent
                ? "bg-blue-50/50 border-primary ring-2 ring-primary/20 shadow-xs"
                : step.isDone
                ? "bg-muted border-emerald-200/90 text-foreground"
                : "bg-muted border-border opacity-60 text-muted-foreground"
            }`}
          >
            <div>
              {/* Step Header */}
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`w-6 h-6 rounded-sm text-xs font-black flex items-center justify-center shrink-0 ${
                    step.isDone
                      ? "bg-emerald-600 text-primary-foreground"
                      : step.isCurrent
                      ? "bg-primary text-primary-foreground animate-pulse"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {step.isDone ? <i className="ri-check-line text-xs" /> : step.id}
                </span>
                <i
                  className={`${step.icon} text-base ${
                    step.isDone
                      ? "text-emerald-600"
                      : step.isCurrent
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                />
              </div>

              {/* Title & Subtitle */}
              <h4 className="text-xs font-black text-foreground leading-tight line-clamp-1">{step.name}</h4>
              <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{step.subtitle}</p>

              {step.details && (
                <p className="text-[10px] text-foreground font-medium mt-1.5 pt-1.5 border-t border-border line-clamp-2">
                  {step.details}
                </p>
              )}
            </div>

            {/* Status indicator tag */}
            <div className="mt-3 pt-2">
              {step.isDone ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                  <i className="ri-checkbox-circle-fill text-[11px]" />{$ui("Done")}</span>
              ) : step.isCurrent ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black text-blue-900 bg-blue-100 px-2 py-0.5 rounded-md uppercase tracking-wider">
                  <i className="ri-play-circle-line text-[11px]" />{$ui("Active")}</span>
              ) : (
                <span className="inline-flex items-center text-[10px] font-medium text-muted-foreground">{$ui("Pending")}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
});
