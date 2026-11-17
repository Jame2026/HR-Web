import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";

interface AnnouncementHeaderProps {
  canManage: boolean;
  onOpenCreateModal: () => void;
}

export const AnnouncementHeader = memo(function AnnouncementHeader({
  canManage,
  onOpenCreateModal,
}: AnnouncementHeaderProps) {
  const $ui = useAppUiText();

  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {$ui("Company Announcements")}
        </h1>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {$ui("Manage your announcements in one place.")}
        </p>
      </div>

      {canManage && (
        <Button
          type="button"
          onClick={onOpenCreateModal}
          className="h-11 rounded-lg bg-violet-600 px-5 text-xs font-semibold text-white shadow-none hover:bg-violet-700 focus-visible:ring-violet-500"
        >
          <i aria-hidden="true" className="ri-add-line size-5" />
          {$ui("New Announcement")}
        </Button>
      )}
    </header>
  );
});
