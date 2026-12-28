import { useLayoutEffect, useRef } from "react";
import { useSidebar } from "./sidebar/useSidebar";
import { useBranchScope } from "@/context/BranchContext";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { useTopBar } from "./topbar/useTopBar";
import MobileDrawer from "./topbar/MobileDrawer";
import GlobalSearch from "./topbar/GlobalSearch";
import NotificationDropdown from "./topbar/NotificationDropdown";
import LanguageSwitcher from "./topbar/LanguageSwitcher";
import ProfileDropdown from "./topbar/ProfileDropdown";

function BranchSelector() {
  const $ui = useUiText();
  const { selectedBranchId, visibleBranches, setSelectedBranchId, isSuperAdmin, isHrDivision, userBranchId } = useBranchScope();
  const allBranches = isSuperAdmin || isHrDivision;
  const options = visibleBranches.filter(branch => allBranches || branch.id === userBranchId);
  const listed = (allBranches && selectedBranchId === "all") || options.some(branch => branch.id === selectedBranchId);
  return (
    <label className="hr-branch">
      <AppIcon className="ri-building-line" />
      <select aria-label="Company and branch" value={selectedBranchId} onChange={event => setSelectedBranchId(event.target.value)}>
        {!listed && <option value={selectedBranchId} disabled>Select branch</option>}
        {allBranches && <option value="all">{$ui("All Branches")}</option>}
        {options.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select>
    </label>
  );
}

export default function TopBar() {
  const { collapsed, toggle } = useSidebar();
  const $ui = useUiText();
  const headerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const style = document.documentElement.style;
    const measure = () => style.setProperty("--app-topbar-height", `${header.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header, { box: "border-box" });
    return () => {
      observer.disconnect();
      style.removeProperty("--app-topbar-height");
    };
  }, []);

  const {
    user,
    displayName,
    avatarUrl,
    can,
    isAdmin,
    isBranchAdmin,
    isEmployee,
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

  return (
    <>
      {/* Mobile drawer — rendered outside <header> for correct z-layer stacking */}
      <MobileDrawer
        open={menuOpen}
        onToggle={() => setMenuOpen((prev) => !prev)}
        onClose={() => setMenuOpen(false)}
        displayName={displayName}
        avatarUrl={avatarUrl}
        userEmail={user?.email}
        handleLogout={handleLogout}
        can={can}
        isBranchAdmin={isBranchAdmin}
        isEmployee={isEmployee}
        canOpenRecycleBin={canOpenRecycleBin}
      />

      <header
        ref={headerRef}
        className="app-topbar sticky top-0 z-40 border-b border-[#eef0f3] bg-card transition-colors duration-200 dark:border-border/70 md:border-border/70"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex h-14 items-center gap-2 px-4 py-0 md:h-auto md:min-h-20 md:gap-5 md:px-6 md:py-4 lg:px-8">
          <button type="button" className="hidden size-9 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-2 md:flex" aria-controls="workspace-sidebar" aria-expanded={!collapsed} aria-label={$ui(collapsed ? "Expand sidebar" : "Collapse sidebar")} onClick={toggle}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          {/* Mobile brand (desktop shows the sidebar logo instead) */}
          <Link to="/" className="flex min-w-0 items-center gap-2 md:hidden" aria-label={$ui("Samaki")}>
            <img src="/logo-icon.png" alt="" className="size-8 shrink-0 object-contain" />
            <span className="truncate text-[16px] font-semibold leading-none tracking-tight text-foreground">{$ui("Samaki")}</span>
          </Link>

          {/* Spacer to push controls to the right */}
          <div className="flex-1 min-w-0" />

          {/* Search, notification, and profile controls grouped together on the right */}
          <div className="topbar-controls ml-auto flex shrink-0 items-center gap-1 md:gap-4">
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

            <BranchSelector />
            {/* Below md the switcher moves into the profile menu. */}
            <div className="hidden md:block"><LanguageSwitcher flagOnly /></div>
            <NotificationDropdown
              open={notifOpen}
              onOpenChange={setNotifOpen}
              previewNotifs={previewNotifs}
              unreadCount={unreadCount}
              onOpen={openNotification}
            />

            {can("settings") && <Link to="/settings" aria-label={$ui("Settings")} className="hr-settings"><AppIcon className="ri-settings-3-line" /></Link>}
            <ProfileDropdown
              open={profileOpen}
              onOpenChange={setProfileOpen}
              displayName={displayName}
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
