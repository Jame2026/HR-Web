import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Announcement } from "../types";
import { AnnouncementExportMenu } from "./AnnouncementExportMenu";

interface AnnouncementHeaderProps {
  publishedCount: number;
  canManage: boolean;
  onExportCSV?: () => void;
  onOpenCreateModal: () => void;
  announcements?: Announcement[];
}

export const AnnouncementHeader = memo(function AnnouncementHeader({
  publishedCount,
  canManage,
  onOpenCreateModal,
  announcements = [],
}: AnnouncementHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 flex-wrap">
          <span>{$ui("Corporate Communications")}</span>
          <i className="ri-arrow-right-s-line text-xs" />
          <span className="text-primary font-bold">{$ui("Broadcast Center")}</span>
        </div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5 flex-wrap">
          <span>{$ui("Company Announcements")}</span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
            {publishedCount}{$ui("Published")}</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">{$ui("Official company broadcasts, executive updates, operational policies, and corporate events.")}</p>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {/* 3-Format Export Dropdown */}
        <AnnouncementExportMenu announcements={announcements} />

        {canManage && (
          <button
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-2 bg-primary hover:bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold transition-all shadow-sm hover:shadow-md cursor-pointer active:scale-98"
          >
            <i className="ri-megaphone-line text-base font-bold" />{$ui("Post Announcement")}</button>
        )}
      </div>
    </div>
  );
});
