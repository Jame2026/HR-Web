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
    <header className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
          {$ui("Company Announcements")}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {$ui("All company announcements are listed below.")}
        </p>
      </div>

      {canManage && (
        <Button
          type="button"
          size="lg"
          onClick={onOpenCreateModal}
          className="rounded-lg px-5 font-semibold shadow-sm"
        >
          <i aria-hidden="true" className="ri-add-line size-5" />
          {$ui("Create Announcement")}
        </Button>
      )}
    </header>
  );
});
