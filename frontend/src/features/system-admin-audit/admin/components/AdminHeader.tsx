import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { MapPin, UserRoundCog } from "lucide-react";

interface AdminHeaderProps {
  isSuperAdmin: boolean;
  userBranchName: string | null;
}

export const AdminHeader = memo(function AdminHeader({
  isSuperAdmin,
  userBranchName,
}: AdminHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="mb-4 flex items-center gap-4">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <UserRoundCog className="size-6" strokeWidth={1.5} aria-hidden />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-medium text-foreground">
            {isSuperAdmin ? $ui("Super Admin Portal") : $ui("Branch Admin Portal")}
          </h1>
          {!isSuperAdmin && userBranchName && (
            <span className="d-badge d-badge-outline h-auto min-h-5 gap-1 rounded-full border-primary text-xs font-medium text-primary">
              <MapPin className="size-3" aria-hidden />
              {userBranchName}
            </span>
          )}
        </div>
        <p className="text-[13px] text-muted-foreground">
          {isSuperAdmin
            ? $ui("Manage roles, permissions and user accounts across all branches.")
            : $ui("Manage and invite staff accounts, assign roles, and review password resets for {{value0}}", { value0: (userBranchName || "your branch") })}
        </p>
      </div>
    </div>
  );
});
