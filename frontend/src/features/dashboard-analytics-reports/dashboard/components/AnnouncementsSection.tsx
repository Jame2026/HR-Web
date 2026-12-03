import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { AnnouncementItem } from "../types";

interface AnnouncementsSectionProps {
  announcements: AnnouncementItem[];
  canAnnouncements: boolean;
}

export const AnnouncementsSection = memo(function AnnouncementsSection({
  announcements,
  canAnnouncements,
}: AnnouncementsSectionProps) {
  const $ui = useAppUiText();
  if (!canAnnouncements) return null;

  const catColors: Record<string, string> = {
    event: "text-primary bg-primary/10",
    policy: "text-warning bg-warning/10",
    news: "text-success bg-success/10",
    benefits: "text-info bg-info/10",
    compliance: "text-destructive bg-destructive/10",
    hr: "text-primary bg-primary/10",
    general: "text-foreground bg-muted",
  };

  const catIcons: Record<string, string> = {
    event: "ri-calendar-event-line",
    policy: "ri-file-text-line",
    news: "ri-newspaper-line",
    benefits: "ri-heart-pulse-line",
    compliance: "ri-shield-check-line",
    hr: "ri-user-settings-line",
    general: "ri-information-line",
  };

  return (
    <div className="bg-card border border-border rounded-2xl shadow-2xs p-5 sm:p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-foreground">{$ui("Latest Announcements")}</h2>
        <Link to="/announcements" className="text-[11px] text-primary font-bold hover:underline">{$ui("View All")}</Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {announcements.slice(0, 4).map((a) => {
          const colClass = catColors[a.category] || catColors.general;
          const iconClass = catIcons[a.category] || catIcons.general;
          const daysAgo = Math.floor((Date.now() - new Date(a.published_at).getTime()) / 86400000);

          return (
            <Link
              to="/announcements"
              key={a.id}
              className="flex gap-3 p-3.5 border border-border rounded-xl hover:border-primary/20 hover:bg-accent transition-all"
            >
              <div className={`w-9 h-9 shrink-0 flex items-center justify-center rounded-lg ${colClass}`}>
                <i className={`${iconClass} text-sm`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-semibold text-foreground leading-tight line-clamp-1">
                    {a.title}
                  </p>
                  {a.pinned && <i className="ri-pushpin-line text-primary text-xs shrink-0 mt-0.5" />}
                </div>
                <p className="text-[12px] text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{a.content}</p>
                <p className="text-[11px] text-muted-foreground mt-2">
                  {daysAgo === 0 ? $ui("Today") : $ui("{{value0}}d ago", { value0: (daysAgo) })}{" "}{$ui("&middot;")}{" "}{a.author_name || $ui("Admin")}
                </p>
              </div>
            </Link>
          );
        })}

        {announcements.length === 0 && (
          <div className="col-span-2 text-center py-8 border border-dashed border-border rounded-xl">
            <p className="text-[13px] text-muted-foreground">{$ui("No announcements yet")}</p>
          </div>
        )}
      </div>
    </div>
  );
});
