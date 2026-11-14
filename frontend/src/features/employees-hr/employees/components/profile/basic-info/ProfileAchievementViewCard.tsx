import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeAchievementItem } from "../../../types";

interface Props {
  ach: EmployeeAchievementItem;
}

export const ProfileAchievementViewCard = memo(function ProfileAchievementViewCard({
  ach,
}: Props) {
  const $ui = useAppUiText();
  const isWeb =
    Boolean(ach.attachment) &&
    !ach.attachment?.includes("amazonaws.com") &&
    (ach.attachment?.startsWith("http") ||
      ach.attachment?.includes(".com") ||
      ach.attachment?.includes(".app") ||
      ach.attachment?.includes(".org") ||
      ach.attachment?.includes(".edu") ||
      ach.attachment?.includes(".io") ||
      ach.attachment?.includes(".dev"));

  const targetUrl = ach.attachment?.startsWith("http")
    ? ach.attachment
    : `https://${ach.attachment}`;

  return (
    <div className="p-4 border border-amber-200/80 rounded-xl bg-amber-50/20 hover:bg-amber-50/40 transition-colors flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-bold text-foreground">{ach.title}</span>
          {ach.year_awarded && (
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
              {ach.year_awarded}
            </span>
          )}
        </div>
        {ach.program_name && (
          <p className="text-xs text-primary font-bold mt-1">{ach.program_name}</p>
        )}
        {ach.organizer_name && (
          <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Organizer:")}{ach.organizer_name} {ach.country ? $ui("· {{value0}}", { value0: (ach.country) }) : ""}
          </p>
        )}
        {ach.remark && (
          <p className="text-[11px] text-foreground italic mt-1.5">{ach.remark}</p>
        )}
      </div>

      {ach.attachment && (
        <div className="pt-2 mt-2 border-t border-amber-100">
          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1.5"
          >
            <i className={isWeb ? "ri-global-line text-blue-600 text-sm" : "ri-attachment-line text-amber-600 text-sm"} />
            <span>{isWeb ? $ui("Visit Website / Live System →") : $ui("View Certificate / Evidence →")}</span>
          </a>
        </div>
      )}
    </div>
  );
});
