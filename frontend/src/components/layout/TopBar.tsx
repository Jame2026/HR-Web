import { useEffect, useRef } from "react";
import { useTopBar } from "./topbar/useTopBar";
import MobileDrawer from "./topbar/MobileDrawer";
import GlobalSearch from "./topbar/GlobalSearch";
import NotificationDropdown from "./topbar/NotificationDropdown";
import ProfileDropdown from "./topbar/ProfileDropdown";
import ThemeToggle from "./topbar/ThemeToggle";
import LanguageSwitcher from "./topbar/LanguageSwitcher";
import WorkspaceNavigation from "./topbar/WorkspaceNavigation";

export default function TopBar() {
  const searchContainerRef = useRef<HTMLDivElement>(null);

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

  // ── Cmd+K / Ctrl+K → focus search ─────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        (searchContainerRef.current as any)?.__focusSearch?.();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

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
        className="sticky top-0 z-40 bg-card/95 backdrop-blur-xl border-b border-border/80 transition-colors duration-200"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex min-h-16 items-center justify-between gap-2 px-3 sm:px-5 lg:px-7 py-2.5">

          {/* Left — Mobile Brand & Desktop Nav Links */}
          <div className="flex items-center gap-3">
            {/* Mobile Brand */}
            <div className="topbar-mobile-brand items-center gap-2">
              <div
                className="w-8 h-8 rounded-sm p-0.5 flex items-center justify-center shadow-xs border border-border shrink-0"
                style={{ backgroundColor: "#ffffff" }}
              >
                <img src="/logo-mark.png" alt="HRM_OPS" className="w-full h-full object-contain" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                HRM_OPS
              </span>
            </div>

            {/* Desktop Nav Links */}
            <WorkspaceNavigation />
          </div>

          {/* Centre — global search (Desktop only) */}
          <div ref={searchContainerRef} className="topbar-global-search flex-1 min-w-0">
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
          </div>

          {/* Right — language, appearance, notifications, profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            <ThemeToggle />

            <NotificationDropdown
              open={notifOpen}
              onOpenChange={setNotifOpen}
              previewNotifs={previewNotifs}
              unreadCount={unreadCount}
              onOpen={openNotification}
            />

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
