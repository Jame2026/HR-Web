import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React, { memo, useRef, useState, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/shared/components/ui/button";
import { useLocation } from "react-router-dom";
import { useBranchScope } from "@/context/BranchContext";
import { NavItem } from "../sidebar/NavItem";
import { SidebarFooter } from "../sidebar/SidebarFooter";
import { DRAWER_GROUPS } from "./constants";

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
      .filter((item) => item.module !== "notifications")
      .map((item) => item.children
        ? {
            ...item,
            children: item.children.filter((child) => child.path === "/recycle-bin"
              ? canOpenRecycleBin
              : can(child.module || item.module)),
          }
        : item)
      .filter((item) => item.children ? item.children.length > 0 : can(item.module)),
  })).filter((group) => group.items.length > 0);

  if (can("settings")) {
    const systemGroup = groups.find((group) => group.label === "System");
    if (systemGroup && !systemGroup.items.some((item) => item.path === "/settings" && !item.children)) {
      systemGroup.items.push({ path: "/settings", label: "Settings", icon: "ri-settings-3-line", module: "settings" });
    } else if (!systemGroup) {
      groups.push({ label: "System", items: [{ path: "/settings", label: "Settings", icon: "ri-settings-3-line", module: "settings" }] });
    }
  }
  return groups;
}

const MobileDrawer = memo(function MobileDrawer({
  open, onClose, displayName, avatarUrl, userEmail, handleLogout, can, isBranchAdmin, canOpenRecycleBin,
}: MobileDrawerProps) {
  const tx = useUiText();
  const location = useLocation();
  const { visibleBranches, selectedBranchId, setSelectedBranchId, userBranchName, isSuperAdmin, isHrDivision } = useBranchScope();
  const touchStartX = useRef(0), touchCurrentX = useRef(0), isDragging = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [confirmLogout, setConfirmLogout] = useState(false);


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
        <Dialog.Overlay data-motion="none" className="mobile-menu-overlay fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          data-motion="none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("mobile-menu-trigger")?.focus();
          }}
          className="mobile-menu-panel"
          style={{
            ...(dragX > 0 ? { transform: `translateX(${dragX}px)` } : {}),
          }}
          onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
          onTouchCancel={() => { isDragging.current = false; setDragX(0); }}
        >
          <button type="button" className="sidebar-edge-toggle" onClick={handleDrawerClose} aria-label={tx("Close menu")}>
            <AppIcon aria-hidden="true" className="ri-arrow-right-s-line text-xl" />
          </button>
          <div className="sidebar-brand">
            <div className="sidebar-brand-link">
              <img src="/logo-mark.png" alt="" />
              <Dialog.Title>{tx("Workspace")}</Dialog.Title>
            </div>
          </div>

          {(canSwitchBranch || userBranchName) && (
            <div className="mx-4 mb-4 rounded-xl border border-border bg-muted/30 px-3 py-3">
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

          <nav aria-label={tx("More Apps & Modules")} className="sidebar-navigation">
            {visibleGroups.map((group) => (
              <div key={group.label} className="sidebar-nav-group">
                <h2 className="sidebar-group-label">{tx(group.label)}</h2>
                <div className="sidebar-nav-rows">
                  {group.items.map((item) => <NavItem key={item.path} item={item} location={location} isExpanded unreadCount={0} onNavigate={handleDrawerClose} />)}
                </div>
              </div>
            ))}
          </nav>

          {confirmLogout ? (
            <div className="shrink-0 space-y-3 border-t border-border p-4">
              <p className="text-sm font-semibold">{tx("Sign Out?")}</p>
              <div className="flex gap-2">
                <Button className="flex-1" variant="outline" onClick={() => setConfirmLogout(false)}>{tx("Cancel")}</Button>
                <Button className="flex-1" variant="destructive" onClick={() => { handleDrawerClose(); handleLogout(); }}>{tx("Log Out")}</Button>
              </div>
            </div>
          ) : (
            <SidebarFooter isExpanded avatarUrl={avatarUrl} displayName={displayName} userEmail={userEmail} signingOut={false} onNavigate={handleDrawerClose} onSignOut={() => setConfirmLogout(true)} />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
});

export default MobileDrawer;
