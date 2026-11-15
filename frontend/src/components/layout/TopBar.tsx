import { useEffect } from "react";
import { useTopBar } from "./topbar/useTopBar";
import MobileDrawer from "./topbar/MobileDrawer";
import GlobalSearch from "./topbar/GlobalSearch";
import NotificationDropdown from "./topbar/NotificationDropdown";
import ProfileDropdown from "./topbar/ProfileDropdown";

export default function TopBar() {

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
        document.getElementById("topbar-search")?.focus();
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
        unreadCount={unreadCount}
      />

      <header
        className="sticky top-0 z-40 bg-card border-b border-border/70 transition-colors duration-200"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex min-h-20 items-center gap-3 px-4 py-4 sm:gap-5 md:px-6 lg:px-8">
          {/* Search stays available on phones, tablets, and desktop. */}
          <div className="topbar-global-search flex-1 min-w-0">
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

          {/* Notification and profile controls match the circular search field. */}
          <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-5">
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
