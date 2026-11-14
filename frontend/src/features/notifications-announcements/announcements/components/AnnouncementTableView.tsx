import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Announcement } from "../types";
import { CATEGORY_CONFIG, PRIORITY_CONFIG, AUDIENCE_CONFIG } from "../constants";

interface AnnouncementTableViewProps {
  announcements: Announcement[];
  canManage: boolean;
  timeAgo: (dateStr: string) => string;
  onOpen: (a: Announcement) => void;
  onCopyLink: (a: Announcement, e?: React.MouseEvent) => void;
  onOpenEditModal: (a: Announcement, e?: React.MouseEvent) => void;
  onDeleteAnnouncement: (a: Announcement, e?: React.MouseEvent) => void;
}

export const AnnouncementTableView = memo(function AnnouncementTableView({
  announcements,
  canManage,
  timeAgo,
  onOpen,
  onCopyLink,
  onOpenEditModal,
  onDeleteAnnouncement,
}: AnnouncementTableViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5">{$ui("Announcement")}</th>
              <th className="px-5 py-3.5">{$ui("Category")}</th>
              <th className="px-5 py-3.5">{$ui("Priority")}</th>
              <th className="px-5 py-3.5">{$ui("Audience")}</th>
              <th className="px-5 py-3.5">{$ui("Author")}</th>
              <th className="px-5 py-3.5">{$ui("Views")}</th>
              <th className="px-5 py-3.5">{$ui("Published")}</th>
              <th className="px-5 py-3.5 text-right">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {announcements.map((a) => {
              const cat = CATEGORY_CONFIG[a.category] || CATEGORY_CONFIG.general;
              const pri = PRIORITY_CONFIG[a.priority] || PRIORITY_CONFIG.normal;
              const aud = AUDIENCE_CONFIG[a.visible_to] || AUDIENCE_CONFIG.all;

              return (
                <tr
                  key={a.id}
                  onClick={() => onOpen(a)}
                  className="hover:bg-accent transition-colors cursor-pointer group"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5 max-w-sm">
                      {a.pinned && <i className="ri-pushpin-fill text-amber-500 text-sm shrink-0" />}
                      <span className="font-extrabold text-foreground group-hover:text-primary transition-colors truncate">
                        {a.title}
                      </span>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${cat.bg} ${cat.color}`}>
                      <i className={cat.icon} />
                      {$ui(cat.label)}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border ${pri.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${pri.dot}`} />
                      {$ui(pri.label)}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${aud.badge}`}>
                      {$ui(aud.label)}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap font-bold text-foreground">
                    {a.author_name}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap font-black text-foreground">
                    {(a.view_count || 0).toLocaleString()}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground font-medium">
                    {timeAgo(a.published_at)}
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div
                      className="flex items-center justify-end gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => onCopyLink(a, e)}
                        className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
                        title={$ui("Copy link")}
                      >
                        <i className="ri-share-forward-line text-sm" />
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => onOpenEditModal(a, e)}
                            className="p-1.5 text-muted-foreground hover:text-primary hover:bg-accent rounded-lg transition-colors cursor-pointer"
                            title={$ui("Edit announcement")}
                          >
                            <i className="ri-edit-line text-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => onDeleteAnnouncement(a, e)}
                            className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title={$ui("Delete announcement")}
                          >
                            <i className="ri-delete-bin-line text-sm" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});
