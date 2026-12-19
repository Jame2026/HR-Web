import { AvatarImageWithFallback } from "@/shared/components/AvatarImageWithFallback";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { memo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useClickOutside } from "./useClickOutside";
import { useTheme } from "@/app/providers/ThemeContext";
import { changeUiLanguage } from "@/i18n";
import { toast } from "@/components/Toast";
import LanguageFlagIcon from "./LanguageFlagIcon";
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
  // can and canOpenRecycleBin are kept in the interface for callers but no
  // longer rendered in this condensed mobile menu.
  isAdmin,
  isBranchAdmin,
  handleLogout,
}: ProfileDropdownProps) {
  const $ui = useAppUiText();
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside([containerRef], () => onOpenChange(false));
  const { t, i18n } = useTranslation();
  const { isDark, toggleTheme, systemThemeMode } = useTheme();
  const [languagePending, setLanguagePending] = useState(false);
  const language = (i18n.resolvedLanguage?.split("-")[0] ?? "en") as "en" | "km";

  const selectLanguage = async (code: "en" | "km") => {
    setLanguagePending(true);
    try {
      await changeUiLanguage(code);
    } catch {
      toast.error($ui("Language could not be loaded. Please try again."));
    } finally {
      setLanguagePending(false);
    }
  };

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
        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/80 bg-card hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-[background-color,transform] duration-200 cursor-pointer text-foreground"
        aria-label={$ui("{{value0}}: {{value1}}", { value0: (t("profile.myProfile")), value1: (displayName) })}
        aria-expanded={open}
      >
        <AvatarImageWithFallback src={avatarUrl} className="h-full w-full rounded-full object-cover">
          <div className="flex h-full w-full items-center justify-center rounded-full bg-accent text-primary text-xs font-semibold md:text-sm">{initials}</div>
        </AvatarImageWithFallback>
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

            {systemThemeMode === "both" && (
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  close();
                }}
                className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-foreground hover:bg-accent transition-colors w-full text-left cursor-pointer"
              >
                <AppIcon className={`${isDark ? 'ri-sun-line' : 'ri-moon-line'} text-sm text-muted-foreground`} />
                {t(isDark ? 'theme.toLight' : 'theme.toDark')}
              </button>
            )}

            {/* The topbar switcher is hidden below md, so the menu carries it here. */}
            <div className="px-4 py-2 md:hidden">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("common.language")}</p>
              <div className="mt-1.5 flex gap-1.5" role="group" aria-label={t("common.language")}>
                {(["en", "km"] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => { void selectLanguage(code); }}
                    disabled={languagePending}
                    aria-pressed={language === code}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[12px] font-medium transition-colors disabled:opacity-60 cursor-pointer ${
                      language === code
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-foreground hover:bg-accent"
                    }`}
                  >
                    <LanguageFlagIcon code={code} className="h-3 w-[1.125rem]" />
                    {code === "km" ? <span lang="km" className="font-khmer">ខ្មែរ</span> : <span lang="en">English</span>}
                  </button>
                ))}
              </div>
            </div>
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
