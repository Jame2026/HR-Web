import { useLayoutEffect, useRef } from "react";
import { useSidebar } from "./sidebar/useSidebar";
import { useBranchScope } from "@/context/BranchContext";
import { BuildingOfficeIcon } from "@heroicons/react/24/outline";
import { Link } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { useTopBar } from "./topbar/useTopBar";
import MobileDrawer from "./topbar/MobileDrawer";
import GlobalSearch from "./topbar/GlobalSearch";
import NotificationDropdown from "./topbar/NotificationDropdown";
import LanguageSwitcher from "./topbar/LanguageSwitcher";
import ProfileDropdown from "./topbar/ProfileDropdown";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from "@/shared/components/ui/dropdown-menu";

function BranchSelector() {
  const $ui = useUiText();
  const { selectedBranchId, visibleBranches, setSelectedBranchId, isSuperAdmin, isHrDivision, userBranchId } = useBranchScope();
  const allBranches = isSuperAdmin || isHrDivision;
  const options = visibleBranches.filter(branch => allBranches || branch.id === userBranchId);
  const listed = (allBranches && selectedBranchId === "all") || options.some(branch => branch.id === selectedBranchId);
  const choices = [
    ...(allBranches ? [{ id: "all", name: $ui("All Departments") }] : []),
    ...options,
  ];
  const selectedName = listed ? choices.find(choice => choice.id === selectedBranchId)?.name : $ui("Select department");
  // "All" keeps the top bar to the icon alone; a specific choice shows its name beside it.
  const shownName = listed && selectedBranchId !== "all" ? selectedName : undefined;
  return (
    <div className="hr-branch">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1 hover:text-primary focus-visible:outline-2" aria-label={`${$ui("Department")}: ${selectedName}`} title={selectedName}>
            <BuildingOfficeIcon className="size-6 shrink-0" aria-hidden="true" />
            {shownName && <span className="max-w-40 truncate text-sm font-semibold">{shownName}</span>}
          </button>
        </DropdownMenuTrigger>
        {/* Above full-screen form panels (z-[60]), like the language menu. */}
        <DropdownMenuContent align="end" sideOffset={8} className="z-[70] w-72 rounded-xl p-1.5">
          <DropdownMenuLabel>{$ui("Department")}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup value={selectedBranchId} onValueChange={setSelectedBranchId} className="max-h-80 overflow-y-auto">
            {choices.map(choice => (
              <DropdownMenuRadioItem key={choice.id} value={choice.id} className="gap-2.5 rounded-lg py-2">
                <BuildingOfficeIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 truncate">{choice.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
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
            <div className="hidden md:block"><LanguageSwitcher /></div>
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
