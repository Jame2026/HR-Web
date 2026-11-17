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
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/60 text-muted-foreground">
              <th scope="col" className="px-5 py-3.5 font-medium">{$ui("Title")}</th>
              <th scope="col" className="px-5 py-3.5 font-medium">{$ui("Audience")}</th>
              <th scope="col" className="px-5 py-3.5 font-medium">{$ui("Priority")}</th>
              <th scope="col" className="px-5 py-3.5 font-medium">{$ui("Published")}</th>
              <th scope="col" className="px-5 py-3.5 font-medium">{$ui("Views")}</th>
              <th scope="col" className="px-5 py-3.5 text-right font-medium">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {announcements.map((announcement) => {
              const category = CATEGORY_CONFIG[announcement.category] || CATEGORY_CONFIG.general;
              const priority = PRIORITY_CONFIG[announcement.priority] || PRIORITY_CONFIG.normal;
              const audience = AUDIENCE_CONFIG[announcement.visible_to] || AUDIENCE_CONFIG.all;

              return (
                <tr key={announcement.id} className="group transition-colors hover:bg-muted/35">
                  <td className="max-w-[360px] px-5 py-4">
                    <button
                      type="button"
                      onClick={() => onOpen(announcement)}
                      className="block max-w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <span className="flex items-center gap-2 font-medium text-foreground transition-colors group-hover:text-primary">
                        {announcement.pinned && <i aria-hidden="true" className="ri-pushpin-fill size-4 shrink-0 text-amber-500" />}
                        <span className="truncate">{announcement.title}</span>
                      </span>
                      <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <i aria-hidden="true" className={`${category.icon} size-3.5`} />
                        {$ui(category.label)}
                      </span>
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-foreground">{$ui(audience.label)}</td>
                  <td className="whitespace-nowrap px-5 py-4">
                    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${priority.badge}`}>
                      <span className={`size-1.5 rounded-full ${priority.dot}`} />
                      {$ui(priority.label)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-foreground">
                    <time dateTime={announcement.published_at}>{formatPublishedDate(announcement.published_at)}</time>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-foreground">
                    <span className="inline-flex items-center gap-2">
                      <i aria-hidden="true" className="ri-eye-line size-4 text-muted-foreground" />
                      {(announcement.view_count || 0).toLocaleString()}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={$ui("Announcement actions")} className="text-muted-foreground hover:text-foreground">
                          <i aria-hidden="true" className="ri-more-2-fill size-5" />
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
    </div>
  );
});
