import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React, { memo, useRef, useState, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/shared/components/ui/button";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "@/app/providers/ThemeContext";
import { useBranchScope } from "@/context/BranchContext";
import { DRAWER_GROUPS } from "./constants";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  displayName: string;
  avatarUrl?: string;
  userEmail?: string;
  handleLogout: () => void;
  can: (module: string) => boolean;
  isBranchAdmin?: boolean;
  canOpenRecycleBin: boolean;
}

function getVisibleGroups(can: MobileDrawerProps["can"], canOpenRecycleBin: boolean) {
  const groups = DRAWER_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .map((item) => item.children
        ? { ...item, children: item.children.filter((child) => can(child.module || item.module)) }
        : item)
      .filter((item) => item.children ? item.children.length > 0 : can(item.module)),
  })).filter((group) => group.items.length > 0);

  if (canOpenRecycleBin) {
    const systemGroup = groups.find((group) => group.label === "System");
    if (systemGroup && !systemGroup.items.some((item) => item.path === "/recycle-bin")) {
      systemGroup.items.push({ path: "/recycle-bin", label: "Recycle Bin", icon: "ri-delete-bin-6-line", module: "admin" });
    }
  }
  return groups;
}

const MobileDrawer = memo(function MobileDrawer({
  open, onClose, displayName, avatarUrl, userEmail, handleLogout, can, isBranchAdmin, canOpenRecycleBin,
}: MobileDrawerProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { visibleBranches, selectedBranchId, setSelectedBranchId, userBranchName, isSuperAdmin, isHrDivision } = useBranchScope();
  const touchStartX = useRef(0), touchCurrentX = useRef(0), isDragging = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const initials = displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  const displayContact = isPhoneSyntheticEmail(userEmail) ? formatDisplayPhone(syntheticEmailToPhone(userEmail)) : userEmail;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchCurrentX.current = e.touches[0].clientX;
    isDragging.current = true;
    setDragX(0);
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current) return;
    touchCurrentX.current = e.touches[0].clientX;
    const dx = e.touches[0].clientX - touchStartX.current;
    if (dx > 0) setDragX(dx);
  };
  const handleTouchEnd = () => {
    isDragging.current = false;
    if (touchCurrentX.current - touchStartX.current > 60) {
      setConfirmLogout(false);
      onClose();
    }
    setDragX(0);
  };

  const visibleGroups = getVisibleGroups(can, canOpenRecycleBin);
  const canSwitchBranch = isSuperAdmin || isHrDivision || (isBranchAdmin && visibleBranches.length > 1);

  const handleDrawerClose = () => {
    setConfirmLogout(false);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => { if (desktop.matches) onClose(); };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open, onClose]);

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => { if (!nextOpen) handleDrawerClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("mobile-menu-trigger")?.focus();
          }}
          className="fixed inset-y-0 right-0 z-[71] flex w-[min(22rem,calc(100vw-2rem))] flex-col border-l border-border bg-card text-card-foreground shadow-xl focus:outline-none"
          style={{
            ...(dragX > 0 ? { transform: `translateX(${dragX}px)` } : {}),
            paddingTop: "env(safe-area-inset-top, 0px)",
            paddingBottom: "env(safe-area-inset-bottom, 0px)",
          }}
          onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border p-4">
            <div className="flex min-w-0 items-center gap-3">
              <img src="/logo-mark.png" alt="" className="h-9 w-9 rounded-lg border border-border object-contain p-1" />
              <Dialog.Title className="text-base font-semibold">{tx("Workspace")}</Dialog.Title>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={isDark ? tx("Switch to Light Mode") : tx("Switch to Dark Mode")}>
                <AppIcon aria-hidden="true" className={isDark ? "ri-sun-line text-lg" : "ri-moon-line text-lg"} />
              </Button>
              <Button variant="ghost" size="icon" onClick={handleDrawerClose} aria-label={tx("Close menu")}>
                <AppIcon aria-hidden="true" className="ri-close-line text-xl" />
              </Button>
            </div>
          </div>

          {(canSwitchBranch || userBranchName) && (
            <div className="border-b border-border bg-muted/40 px-4 py-3">
              {canSwitchBranch ? (
                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-muted-foreground">{tx("Branch / BU")}</span>
                  <select value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)} className="min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {visibleBranches.length === 0 && <option value="">{tx("No BU")}</option>}
                    {visibleBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.is_site ? tx("↳ {{value0}} (Site)", { value0: branch.name }) : branch.name}</option>)}
                  </select>
                </label>
              ) : <p className="flex items-center gap-2 text-sm font-medium"><AppIcon aria-hidden="true" className="ri-building-line text-primary" /><span className="truncate">{userBranchName}</span></p>}
            </div>
          )}

          <nav aria-label={tx("More Apps & Modules")} className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
            {visibleGroups.map((group) => (
              <div key={group.label}>
                <h2 className="mb-2 px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">{tx(group.label)}</h2>
                <div className="space-y-1">
                  {group.items.map((raw) => {
                    const item = raw.children?.length === 1 ? { ...raw.children[0], module: raw.children[0].module || raw.module } : raw;
                    const links = item.children?.length ? item.children : [item];
                    return (
                      <div key={item.path}>
                        {item.children && <p className="px-3 py-2 text-sm font-medium text-muted-foreground">{tx(item.label)}</p>}
                        {links.map((link) => {
                          const [path, query] = link.path.split("?");
                          const workingOutside = path === "/missions" && query === "tab=working-outside" && ["/working-outside/create", "/working-outside/request"].includes(location.pathname);
                          const active = workingOutside || (location.pathname === path && (query ? location.search === `?${query}` : !location.search));
                          return (
                            <Link key={link.path} to={link.path} onClick={handleDrawerClose} aria-current={active ? "page" : undefined}
                              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${item.children ? "ml-3" : ""} ${active ? "bg-accent text-accent-foreground" : "text-foreground hover:bg-muted"}`}>
                              <AppIcon aria-hidden="true" className={`${link.icon || item.icon} shrink-0 text-lg ${active ? "text-primary" : "text-muted-foreground"}`} />
                              <span className="min-w-0 leading-relaxed">{tx(link.label)}</span>
                            </Link>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="shrink-0 border-t border-border bg-muted/30 p-4">
            {confirmLogout ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold">{tx("Sign Out?")}</p>
                <div className="flex gap-2">
                  <Button className="flex-1" variant="outline" onClick={() => setConfirmLogout(false)}>{tx("Cancel")}</Button>
                  <Button className="flex-1" variant="destructive" onClick={() => { handleDrawerClose(); handleLogout(); }}>{tx("Log Out")}</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link to="/profile" onClick={handleDrawerClose} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {avatarUrl ? <img src={avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-sm font-semibold text-primary">{initials}</span>}
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{displayName}</span><span className="block truncate text-xs text-muted-foreground">{displayContact}</span></span>
                </Link>
                <Button variant="ghost" size="icon" onClick={() => setConfirmLogout(true)} aria-label={tx("Sign out")}><AppIcon aria-hidden="true" className="ri-logout-box-r-line text-lg" /></Button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
});

export default MobileDrawer;
