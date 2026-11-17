import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { Announcement } from "../types";
import { CATEGORY_CONFIG, PRIORITY_CONFIG, AUDIENCE_CONFIG } from "../constants";

interface AnnouncementTableViewProps {
  announcements: Announcement[];
  canManage: boolean;
  onOpen: (announcement: Announcement) => void;
  onCopyLink: (announcement: Announcement, event?: React.MouseEvent) => void;
  onOpenEditModal: (announcement: Announcement, event?: React.MouseEvent) => void;
  onDeleteAnnouncement: (announcement: Announcement, event?: React.MouseEvent) => void;
}

function formatPublishedDate(dateString: string) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(getUiLocale("en-US"), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export const AnnouncementTableView = memo(function AnnouncementTableView({
  announcements,
  canManage,
  onOpen,
  onCopyLink,
  onOpenEditModal,
  onDeleteAnnouncement,
}: AnnouncementTableViewProps) {
  const $ui = useAppUiText();

  return (
    <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <thead>
            <tr className="h-11 border-b border-border/60 bg-muted/25 text-[11px] text-muted-foreground">
              <th scope="col" className="w-[36%] px-4 py-3 font-semibold">{$ui("Announcement")}</th>
              <th scope="col" className="px-4 py-3 font-semibold">{$ui("Audience")}</th>
              <th scope="col" className="px-4 py-3 font-semibold">{$ui("Published")}</th>
              <th scope="col" className="px-4 py-3 font-semibold">{$ui("Category")}</th>
              <th scope="col" className="px-4 py-3 font-semibold">{$ui("Priority")}</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {announcements.map((announcement) => {
              const category = CATEGORY_CONFIG[announcement.category] || CATEGORY_CONFIG.general;
              const priority = PRIORITY_CONFIG[announcement.priority] || PRIORITY_CONFIG.normal;
              const audience = AUDIENCE_CONFIG[announcement.visible_to] || AUDIENCE_CONFIG.all;

              return (
                <tr key={announcement.id} className="group h-16 transition-colors hover:bg-muted/20">
                  <td className="max-w-[360px] px-4 py-4">
                    <button
                      type="button"
                      onClick={() => onOpen(announcement)}
                      className="block max-w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold text-foreground transition-colors group-hover:text-violet-600">
                        {announcement.pinned && <i aria-hidden="true" className="ri-pushpin-fill size-4 shrink-0 text-amber-500" />}
                        <span className="truncate">{announcement.title}</span>
                      </span>
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">
                    <span className="inline-flex rounded bg-muted/70 px-2 py-1 text-[10px] font-medium text-muted-foreground">{$ui(audience.label)}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-[11px] text-muted-foreground">
                    <time dateTime={announcement.published_at}>{formatPublishedDate(announcement.published_at)}</time>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-[11px] text-muted-foreground">{$ui(category.label)}</td>
                  <td className="whitespace-nowrap px-4 py-4">
                    <span className={`inline-flex items-center rounded px-2 py-1 text-[10px] ${priority.badge}`}>
                      {$ui(priority.label)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={$ui("Announcement actions")} className="text-muted-foreground hover:text-foreground">
                          <i aria-hidden="true" className="ri-more-fill size-5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 rounded-lg">
                        <DropdownMenuItem onClick={() => onOpen(announcement)}>
                          <i aria-hidden="true" className="ri-eye-line size-4" />
                          {$ui("View announcement")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(event) => onCopyLink(announcement, event)}>
                          <i aria-hidden="true" className="ri-link-m size-4" />
                          {$ui("Copy link")}
                        </DropdownMenuItem>
                        {canManage && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={(event) => onOpenEditModal(announcement, event)}>
                              <i aria-hidden="true" className="ri-edit-line size-4" />
                              {$ui("Edit announcement")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(event) => onDeleteAnnouncement(announcement, event)} className="text-destructive focus:text-destructive">
                              <i aria-hidden="true" className="ri-delete-bin-line size-4" />
                              {$ui("Delete announcement")}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
    </div>
  );
});
