import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { useTopBar } from "./topbar/useTopBar";
import MobileDrawer from "./topbar/MobileDrawer";
import GlobalSearch from "./topbar/GlobalSearch";
import NotificationDropdown from "./topbar/NotificationDropdown";
import LanguageSwitcher from "./topbar/LanguageSwitcher";
import ProfileDropdown from "./topbar/ProfileDropdown";

export default function TopBar() {
  const $ui = useUiText();

  const {
    user,
    displayName,
    avatarUrl,
    can,
    isAdmin,
    isBranchAdmin,
    canOpenRecycleBin,
    handleLogout,
    menuOpen, setMenuOpen,
    notifOpen, setNotifOpen,
    profileOpen, setProfileOpen,
    previewNotifs,
    unreadCount,
    openNotification,
    searchQuery, setSearchQuery,
    searchResults,
    searchOpen, setSearchOpen,
    searchLoading,
    handleSelectResult,
    clearSearch,
  } = useTopBar();

  useEffect(() => {
    const handleToggle = () => setMenuOpen((prev) => !prev);
    window.addEventListener("toggle-mobile-drawer", handleToggle);
    return () => window.removeEventListener("toggle-mobile-drawer", handleToggle);
  }, [setMenuOpen]);


  return (
    <>
      {/* Mobile drawer — rendered outside <header> for correct z-layer stacking */}
      <MobileDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        displayName={displayName}
        avatarUrl={avatarUrl}
        userEmail={user?.email}
        handleLogout={handleLogout}
        can={can}
        isBranchAdmin={isBranchAdmin}
        canOpenRecycleBin={canOpenRecycleBin}
      />

      <header
        className="sticky top-0 z-40 bg-card border-b border-border/70 transition-colors duration-200"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex min-h-20 items-center gap-3 px-4 py-4 sm:gap-5 md:px-6 lg:px-8">
          {/* Mobile brand (desktop shows the sidebar logo instead) */}
          <Link to="/" className="flex min-w-0 items-center gap-2 md:hidden" aria-label={$ui("HRSystem")}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-card p-1">
              <img src="/logo-icon.png" alt="" className="h-full w-full rounded-full object-contain" />
            </span>
            <span className="truncate text-sm font-bold tracking-tight text-foreground">{$ui("HRSystem")}</span>
          </Link>

          {/* Spacer to push controls to the right */}
          <div className="flex-1 min-w-0" />

          {/* Search, notification, and profile controls grouped together on the right */}
          <div className="topbar-controls ml-auto flex shrink-0 items-center gap-2 sm:gap-4">
            <GlobalSearch
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              searchResults={searchResults}
              searchOpen={searchOpen}
              setSearchOpen={setSearchOpen}
              searchLoading={searchLoading}
              onSelectResult={handleSelectResult}
              onClear={clearSearch}
            />

            <NotificationDropdown
              open={notifOpen}
              onOpenChange={setNotifOpen}
              previewNotifs={previewNotifs}
              unreadCount={unreadCount}
              onOpen={openNotification}
            />

            {/* Below md the switcher moves into the profile menu. */}
            <div className="hidden md:block">
              <LanguageSwitcher codeLabel />
            </div>

            <ProfileDropdown
              open={profileOpen}
              onOpenChange={setProfileOpen}
              displayName={displayName}
              avatarUrl={avatarUrl}
              userEmail={user?.email}
              can={can}
              isAdmin={isAdmin}
              isBranchAdmin={isBranchAdmin}
              canOpenRecycleBin={canOpenRecycleBin}
              handleLogout={handleLogout}
            />
          </div>
        </div>
      </header>
    </>
  );
}
