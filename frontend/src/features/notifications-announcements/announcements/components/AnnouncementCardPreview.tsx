import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AnnouncementFormState } from "../types";
import { CATEGORY_CONFIG, PRIORITY_CONFIG, AUDIENCE_CONFIG } from "../constants";

interface AnnouncementCardPreviewProps {
  form: AnnouncementFormState;
}

export const AnnouncementCardPreview = memo(function AnnouncementCardPreview({
  form,
}: AnnouncementCardPreviewProps) {
  const $ui = useAppUiText();
  const cat = CATEGORY_CONFIG[form.category] || CATEGORY_CONFIG.general;
  const pri = PRIORITY_CONFIG[form.priority] || PRIORITY_CONFIG.normal;
  const aud = AUDIENCE_CONFIG[form.visible_to] || AUDIENCE_CONFIG.all;

  return (
    <div className="p-4 bg-muted rounded-2xl border border-border space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">{$ui("Card Preview")}</span>
        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${cat.bg} ${cat.color} flex items-center gap-1`}>
          <i className={cat.icon} />
          {$ui(cat.label)}
        </span>
      </div>

      <div className="bg-white p-4 rounded-xl border border-border shadow-xs space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-bold text-foreground leading-snug">
            {form.title || $ui("Untitled Announcement Headline")}
          </h4>
          <span className={`text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-1 shrink-0 ${pri.badge}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${pri.dot}`} />
            {$ui(pri.label)}
          </span>
        </div>

        <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
          {form.content || $ui("Your announcement message will appear here in the live broadcast feed...")}
        </p>

        <div className="pt-2 border-t border-gray-50 flex items-center justify-between text-[10px] text-muted-foreground">
          <span>{$ui("By")}{" "}{form.author_name || $ui("You")} · {form.author_role || $ui("Corporate Operations")}</span>
          <span className={`px-1.5 py-0.5 rounded border ${aud.badge}`}>{$ui(aud.label)}</span>
        </div>
      </div>
    </div>
  );
});
