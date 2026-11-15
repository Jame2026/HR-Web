import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { memo, useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useClickOutside } from "./useClickOutside";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

interface ProfileDropdownProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayName: string;
  avatarUrl?: string;
  userEmail?: string;
  can: (module: string) => boolean;
  isAdmin: boolean;
  isBranchAdmin?: boolean;
  canOpenRecycleBin: boolean;
  handleLogout: () => void;
}

/**
 * Profile avatar button + dropdown menu.
 *
 * React.memo'd — only re-renders when profile state or permissions change,
 * not on search keystrokes or notification badge updates.
 */
const ProfileDropdown = memo(function ProfileDropdown({
  open,
  onOpenChange,
  displayName,
  avatarUrl,
  userEmail,
  can,
  isAdmin,
  isBranchAdmin,
  canOpenRecycleBin,
  handleLogout,
}: ProfileDropdownProps) {
  const $ui = useAppUiText();
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside([containerRef], () => onOpenChange(false));
  const { t } = useTranslation();

  const initials = displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  const displayContact = isPhoneSyntheticEmail(userEmail)
    ? formatDisplayPhone(syntheticEmailToPhone(userEmail))
    : userEmail;

  const close = () => onOpenChange(false);

  return (
    <div className="relative" ref={containerRef}>
      <button
        id="topbar-profile-btn"
        type="button"
        onClick={() => onOpenChange(!open)}
        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/50 bg-accent hover:bg-accent active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-[background-color,transform] duration-200 cursor-pointer text-foreground"
        aria-label={$ui("{{value0}}: {{value1}}", { value0: (t("profile.myProfile")), value1: (displayName) })}
        aria-expanded={open}
      >
        {avatarUrl
          ? <img src={avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
          : <div className="flex h-full w-full items-center justify-center rounded-full bg-accent text-primary text-sm font-semibold">{initials}</div>
        }
      </button>

      {open && (
        <div data-motion="popover" className="absolute right-0 top-full mt-2 w-56 bg-popover text-popover-foreground rounded-2xl shadow-2xl border border-border overflow-hidden z-50">
          {/* User header */}
          <div className="px-4 py-3 border-b border-border">
            <p className="text-[13px] font-bold text-foreground truncate">{displayName}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{displayContact}</p>
          </div>

          {/* Menu items */}
          <div className="py-1">
            <Link
              to="/profile"
              onClick={close}
              className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-foreground hover:bg-accent transition-colors"
            >
              <AppIcon className="ri-user-line text-sm text-muted-foreground" /> {t("profile.myProfile")}
            </Link>

            <Link
              to="/settings/preferences"
              onClick={close}
              className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-foreground hover:bg-accent transition-colors"
            >
              <AppIcon className="ri-settings-3-line text-sm text-muted-foreground" /> {t("profile.settings")}
            </Link>

            {(isAdmin || isBranchAdmin) && (
              <Link
                to="/admin"
                onClick={close}
                className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-foreground hover:bg-accent transition-colors"
              >
                <AppIcon className="ri-admin-line text-sm text-muted-foreground" /> {t("profile.adminPortal")}
              </Link>
            )}

            {(isAdmin || canOpenRecycleBin) && (
              <Link
                to="/recycle-bin"
                onClick={close}
                className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-foreground hover:bg-accent transition-colors"
              >
                <AppIcon className="ri-delete-bin-6-line text-sm text-muted-foreground" /> {t("profile.recycleBin")}
              </Link>
            )}

            {can("analytics") && (
              <Link
                to="/analytics"
                onClick={close}
                className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-foreground hover:bg-accent transition-colors"
              >
                <AppIcon className="ri-bar-chart-2-line text-sm text-muted-foreground" /> {t("profile.analytics")}
              </Link>
            )}
          </div>

          {/* Sign out */}
          <div className="border-t border-border py-1">
            <button
              onClick={handleLogout}
              className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors w-full text-left cursor-pointer"
            >
              <AppIcon className="ri-logout-box-r-line text-sm" /> {t("profile.signOut")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

export default ProfileDropdown;
