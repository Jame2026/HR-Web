import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { FormattedCredential } from "./candidateInfoUtils";

interface CredentialColumnProps {
  title: string;
  badge: string;
  icon: string;
  colorTheme: "purple" | "blue";
  items: FormattedCredential[];
}

export const CredentialColumn = memo(function CredentialColumn({
  title,
  badge,
  icon,
  colorTheme,
  items,
}: CredentialColumnProps) {
  const $ui = useAppUiText();
  const isPurple = colorTheme === "purple";
  const iconBg = isPurple ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700";
  const badgeClass = isPurple ? "bg-purple-50 text-purple-700 border-purple-200/70" : "bg-blue-50 text-blue-700 border-blue-200/70";
  const borderLeft = isPurple ? "border-l-purple-500" : "border-l-blue-500";
  const dateClass = isPurple ? "bg-purple-50 text-purple-700 border-purple-200/70" : "bg-blue-50 text-blue-700 border-blue-200/70";
  const orgIcon = isPurple ? "ri-bank-line text-purple-600" : "ri-building-2-line text-blue-600";
  const bulletDot = isPurple ? "bg-purple-400" : "bg-blue-400";

  return (
    <div className="bg-muted rounded-sm border border-border p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-sm flex items-center justify-center text-sm font-bold shadow-2xs ${iconBg}`}>
            <i className={`${icon} text-base`} />
          </div>
          <div>
            <h4 className="text-xs font-black text-foreground uppercase tracking-wider">{title}</h4>
            <span className="text-[10px] font-bold text-muted-foreground">
              {items.length} {items.length === 1 ? $ui("Record") : $ui("Records")}
            </span>
          </div>
        </div>
        <span className={`px-2.5 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-wider border ${badgeClass}`}>
          {badge}
        </span>
      </div>

      <div className="space-y-3.5">
        {items.map((item) => (
          <div
            key={item.id}
            className={`p-4 sm:p-4.5 bg-white rounded-sm border border-border border-l-4 ${borderLeft} shadow-2xs hover:shadow-xs transition-all duration-150 space-y-2.5 overflow-hidden`}
          >
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h5 className="text-[13px] sm:text-sm font-extrabold text-foreground tracking-tight leading-snug break-words">
                  {item.title}
                </h5>
                {item.organization && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground mt-1 break-words">
                    <i className={`${orgIcon} text-xs shrink-0`} />
                    <span className="break-words">{item.organization}</span>
                  </div>
                )}
              </div>
              {item.dateRange && (
                <span className={`self-start sm:self-auto shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-[10px] font-mono font-bold border ${dateClass}`}>
                  <i className="ri-calendar-line text-[10px]" />
                  {item.dateRange}
                </span>
              )}
            </div>
            {item.highlights && item.highlights.length > 0 && (
              <ul className="pt-2.5 border-t border-border space-y-2">
                {item.highlights.map((bullet, bIdx) => (
                  <li key={bIdx} className="flex items-start gap-2.5 text-xs text-foreground leading-relaxed break-words">
                    <span className={`w-1.5 h-1.5 rounded-sm ${bulletDot} mt-1.5 shrink-0`} />
                    <span className="flex-1 min-w-0 break-words">{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
});
