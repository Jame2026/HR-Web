import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useLocation, type Location } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { useBranchScope } from "@/context/BranchContext";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";
import { isNavRouteActive } from "../sidebar/navigation";
import { DRAWER_GROUPS, type DrawerGroup, type DrawerItem } from "./constants";
import { assetNavigationItems } from "@/features/it-assets-tools/it/assetNavigationItems";

interface MobileDrawerProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  displayName: string;
  avatarUrl?: string;
  userEmail?: string;
  handleLogout: () => void;
  can: (module: string) => boolean;
  isBranchAdmin?: boolean;
  isEmployee?: boolean;
  canOpenRecycleBin: boolean;
}

/**
 * Keeps a CSS-transitioned element mounted long enough to animate both ways.
 *
 * The element must mount closed, have that closed frame painted, and only then
 * flip open; mounting it already open would paint it in place and skip the
 * slide-in. Two frames are required: the first effect run commits the closed
 * state without necessarily painting it, so a single rAF can fire before the
 * browser has laid the panel out off-screen, leaving no transition to run.
 */
function useSlideTransition(open: boolean, exitMs: number) {
  const [mounted, setMounted] = useState(open);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setActive(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setActive(false);
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs]);

  return { mounted, active };
}

/** Groups and items the current user may see, in menu order. */
function getVisibleGroups(can: MobileDrawerProps["can"], isEmployee: boolean | undefined, canOpenRecycleBin: boolean, canManageApprovalFlows: boolean): DrawerGroup[] {
  const groups = DRAWER_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => item.module !== "notifications")
      .map((item) =>
        item.children
          ? {
              ...item,
              children: item.children.filter((child) => {
                if (child.path === "/recycle-bin") return canOpenRecycleBin;
                if (child.path === "/admin/approval-flows") return canManageApprovalFlows;
                return can(child.module || item.module);
              }),
            }
          : item
      )
      .filter((item) => (item.children ? item.children.length > 0 : can(item.module))),
  })).filter((group) => group.items.length > 0);

  // SYSTEM_ITEMS already ships an Administration row at `/settings` (a parent
  // with children). Only add the plain Settings leaf when that row did not
  // survive the permission filter; matching on path alone keeps the item key
  // unique, since the drawer keys rows by path.
  if (can("settings")) {
    const systemGroup = groups.find((group) => group.label === "System");
    // The Administration row shares the /settings path but is a toggle with
    // children, so it does not expose the general Settings page. Add a separate
    // Settings leaf, matching the desktop sidebar.
    const hasSettingsLeaf = systemGroup?.items.some(
      (item) => item.path === "/settings" && (!item.children || item.children.length === 0),
    ) ?? false;
    if (systemGroup && !hasSettingsLeaf) {
      systemGroup.items.push({ path: "/settings", label: "Settings", icon: "ri-settings-3-line", module: "settings" });
    } else if (!systemGroup) {
      groups.push({
        label: "System",
        items: [{ path: "/settings", label: "Settings", icon: "ri-settings-3-line", module: "settings" }],
      });
    }
  }
  // Mirror the desktop sidebar: expose Assets as its own group (with its action
  // children) for users who can manage assets, instead of nesting it under
  // Operations.
  if (!isEmployee && can("assets")) {
    const children = assetNavigationItems
      .filter((item) => can("assets") && (can("it-management") || !item.manageOnly))
      .map((item) => ({
        path: `/assets?tab=${item.key}${item.action ? `&action=${item.action}` : ""}`,
        label: item.label,
        icon: item.icon,
        module: item.manageOnly ? "it-management" : "assets",
      }));
    const assetsGroup: DrawerGroup = {
      label: "Assets",
      items: [
        {
          path: "/assets",
          label: "Assets",
          icon: "ri-computer-line",
          module: "assets",
          children,
        },
      ],
    };
    const opsIndex = groups.findIndex((g) => g.label === "Operations");
    if (opsIndex >= 0) {
      groups.splice(opsIndex + 1, 0, assetsGroup);
    } else {
      groups.push(assetsGroup);
    }
  }

  return groups;
}

/** A single navigable row. */
function DrawerLeaf({
  item,
  active,
  onNavigate,
}: {
  readonly item: DrawerItem;
  readonly active: boolean;
  readonly onNavigate: () => void;
}) {
  const tx = useUiText();
  return (
    <Link to={item.path} onClick={onNavigate} aria-current={active ? "page" : undefined} className="mobile-drawer-item">
      <AppIcon aria-hidden="true" className={`${item.icon} mobile-drawer-item-icon`} />
      <span className="mobile-drawer-item-label">{tx(item.label)}</span>
    </Link>
  );
}

/**
 * An expandable group. The parent owns the open-group state, so opening one
 * group closes whichever was open before.
 */
function DrawerGroupRow({
  group,
  location,
  isParentActive,
  isOpen,
  onToggle,
  onNavigate,
}: {
  readonly group: DrawerItem;
  readonly location: Location;
  readonly isParentActive: boolean;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly onNavigate: () => void;
}) {
  const tx = useUiText();
  const panelId = useId();
  const children = group.children ?? [];

  return (
    <div className="mobile-drawer-group" data-open={isOpen} data-active={isParentActive}>
      <button
        type="button"
        onClick={onToggle}
        className="mobile-drawer-item mobile-drawer-group-toggle"
        aria-expanded={isOpen}
        aria-controls={panelId}
      >
        <AppIcon aria-hidden="true" className={`${group.icon} mobile-drawer-item-icon`} />
        <span className="mobile-drawer-item-label">{tx(group.label)}</span>
        <AppIcon aria-hidden="true" className="ri-arrow-down-s-line mobile-drawer-item-chevron" />
      </button>

      <div id={panelId} className="mobile-drawer-subnav" data-open={isOpen} aria-hidden={!isOpen} inert={!isOpen}>
        <div className="mobile-drawer-subnav-inner">
          <div className="mobile-drawer-sublinks">
            {children.map((child) => (
              <Link
                key={`${child.path}:${child.label}`}
                to={child.path}
                onClick={onNavigate}
                aria-current={isNavRouteActive(child.path, location, true) ? "page" : undefined}
                className="mobile-drawer-child"
              >
                {tx(child.label)}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Bottom sheet that switches the active branch using the shared branch state. */
function BranchSheet({ onClose }: { readonly onClose: () => void }) {
  const tx = useUiText();
  const { visibleBranches, selectedBranchId, setSelectedBranchId } = useBranchScope();
  const headingId = useId();
  const { mounted, active } = useSlideTransition(true, 240);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  if (!mounted) return null;

  return (
    <>
      {/* Real button, not a clickable div: Esc and keyboard users can reach it. */}
      <button
        type="button"
        tabIndex={-1}
        className="mobile-drawer-sheet-backdrop"
        data-open={active}
        onClick={onClose}
        aria-label={tx("Close menu")}
      />
      <dialog
        ref={dialogRef}
        className="mobile-drawer-sheet"
        data-open={active}
        aria-labelledby={headingId}
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
      >
        <span className="mobile-drawer-sheet-handle" aria-hidden="true" />
        <div className="mobile-drawer-sheet-header">
          <h2 id={headingId} className="mobile-drawer-sheet-title">
            {tx("Switch branch")}
          </h2>
          <p className="mobile-drawer-sheet-caption">{tx("Choose the workplace you are working in.")}</p>
        </div>

        <div className="mobile-drawer-sheet-list" role="radiogroup" aria-labelledby={headingId}>
          {visibleBranches.length === 0 ? (
            <p className="mobile-drawer-sheet-empty">{tx("No branch is assigned to your account.")}</p>
          ) : (
            visibleBranches.map((branch) => {
              const checked = branch.id === selectedBranchId;
              return (
                <button
                  key={branch.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => {
                    setSelectedBranchId(branch.id);
                    onClose();
                  }}
                  className="mobile-drawer-sheet-option"
                >
                  <AppIcon aria-hidden="true" className="ri-building-line mobile-drawer-item-icon" />
                  <span className="mobile-drawer-sheet-option-label">
                    {branch.is_site ? tx("↳ {{value0}} (Site)", { value0: branch.name }) : branch.name}
                  </span>
                  {checked && <AppIcon aria-hidden="true" className="ri-check-line mobile-drawer-sheet-option-check" />}
                </button>
              );
            })
          )}
        </div>

        <div className="mobile-drawer-sheet-footer">
          <Button className="w-full" variant="outline" onClick={onClose}>
            {tx("Cancel")}
          </Button>
        </div>
      </dialog>
    </>
  );
}

const MobileDrawer = memo(function MobileDrawer({
  open,
  onToggle,
  onClose,
  displayName,
  avatarUrl,
  userEmail,
  handleLogout,
  can,
  isBranchAdmin,
  isEmployee,
  canOpenRecycleBin,
}: MobileDrawerProps) {
  const tx = useUiText();
  const location = useLocation();
  const {
    visibleBranches,
    effectiveBranchName,
    userBranchName,
    isSuperAdmin,
    isHrDivision,
  } = useBranchScope();

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [branchSheetOpen, setBranchSheetOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [dragX, setDragX] = useState(0);

  const titleId = useId();
  const panelRef = useRef<HTMLDialogElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const touchStartX = useRef(0);
  const touchCurrentX = useRef(0);
  const isDragging = useRef(false);

  const groups = useMemo(() => getVisibleGroups(can, isEmployee, canOpenRecycleBin, isSuperAdmin), [can, isEmployee, canOpenRecycleBin, isSuperAdmin]);
  const canSwitchBranch = isSuperAdmin || isHrDivision || (Boolean(isBranchAdmin) && visibleBranches.length > 1);
  const branchLabel = effectiveBranchName || userBranchName || tx("No BU");

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const contact = isPhoneSyntheticEmail(userEmail)
    ? formatDisplayPhone(syntheticEmailToPhone(userEmail))
    : userEmail;

  /** The group that owns the current route opens by default. */
  const activeGroupPath = useMemo(() => {
    const owner = groups.find((group) =>
      group.items.some((item) =>
        item.children?.length
          ? item.children.some((child) => isNavRouteActive(child.path, location, true))
          : isNavRouteActive(item.path, location)
      )
    );
    const item = owner?.items.find((entry) =>
      entry.children?.length
        ? entry.children.some((child) => isNavRouteActive(child.path, location, true))
        : isNavRouteActive(entry.path, location)
    );
    return item?.path ?? null;
  }, [groups, location]);

  const closeDrawer = useCallback(() => {
    setConfirmLogout(false);
    setBranchSheetOpen(false);
    setDragX(0);
    isDragging.current = false;
    onClose();
    // Focus goes back to the control that opened the drawer, once it is the
    // user's turn to tab again (the panel becomes inert on the same commit).
    requestAnimationFrame(() => toggleRef.current?.focus({ preventScroll: true }));
  }, [onClose]);

  // Reset transient UI whenever the drawer opens.
  useEffect(() => {
    if (!open) return;
    setConfirmLogout(false);
    setBranchSheetOpen(false);
    setDragX(0);
    setOpenGroup(activeGroupPath);
    panelRef.current?.focus({ preventScroll: true });
  }, [open, activeGroupPath]);

  // Close if the viewport grows into desktop territory mid-session.
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (desktop.matches) onClose();
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open, onClose]);

  // A route change always closes the drawer, including navigation that did not
  // go through one of the drawer's own links (search, notifications, browser back).
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    if (open) closeDrawer();
  }, [location.pathname, open, closeDrawer]);

  // Lock body scroll while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const { body } = document;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [open]);

  // Esc closes the drawer (branch sheet first), Tab stays inside the panel.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (branchSheetOpen) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusables = panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      const insidePanel = current instanceof Node && panel.contains(current);

      if (event.shiftKey && (current === first || !insidePanel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !insidePanel)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, branchSheetOpen, closeDrawer]);

  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0].clientX;
    touchCurrentX.current = event.touches[0].clientX;
    isDragging.current = true;
    setDragX(0);
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    if (!isDragging.current) return;
    touchCurrentX.current = event.touches[0].clientX;
    const dx = event.touches[0].clientX - touchStartX.current;
    // Swipe right to dismiss; leftward movement is ignored.
    if (dx > 0) setDragX(dx);
  };

  const handleTouchEnd = () => {
    isDragging.current = false;
    if (touchCurrentX.current - touchStartX.current > 60) closeDrawer();
    setDragX(0);
  };

  const handleSignOut = () => {
    closeDrawer();
    handleLogout();
  };

  // Inline transform wins over the class rule while dragging, and data-dragging
  // disables the transition so the drawer and its toggle track the finger 1:1.
  const shellStyle = dragX > 0 ? { transform: `translate(${dragX}px, -50%)` } : undefined;

  return (
    <>
      <div
        className="mobile-drawer-overlay"
        data-open={open}
        aria-hidden="true"
        onClick={closeDrawer}
      />

      {/*
        One transformed shell holds both the panel and its edge toggle, so the
        toggle is attached to the drawer's left edge and travels with it. The
        toggle is a sibling of the panel, not a child, so it stays outside the
        panel's inert/aria-hidden region while the drawer is closed.
      */}
      <div
        className="mobile-drawer-shell"
        data-open={open}
        data-dragging={dragX > 0}
        style={shellStyle}
      >
        <button
          ref={toggleRef}
          type="button"
          id="mobile-menu-trigger"
          onClick={() => (open ? closeDrawer() : onToggle())}
          className="mobile-drawer-toggle"
          data-open={open}
          aria-label={open ? tx("Close menu") : tx("Open menu")}
          aria-expanded={open}
          aria-controls="mobile-drawer-panel"
        >
          <AppIcon
            aria-hidden="true"
            className={`${open ? "ri-arrow-right-s-line" : "ri-arrow-left-s-line"} text-sm`}
          />
        </button>

        {/*
          A native <dialog> keeps the real dialog role and focus behaviour. It stays
          non-modal (`open` without showModal) because the shell animates it, so the
          existing aria-modal/inert/focus-trap handling below still applies.
        */}
        <dialog
          ref={panelRef}
          id="mobile-drawer-panel"
          open={open}
          aria-modal="true"
          aria-labelledby={titleId}
          aria-hidden={!open}
          inert={!open}
          tabIndex={-1}
          className="mobile-drawer-panel"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => {
            isDragging.current = false;
            setDragX(0);
          }}
        >
          <div className="mobile-drawer-header">
            <div className="mobile-drawer-brand">
              <img src="/logo-mark.png" alt="" />
              <div className="mobile-drawer-brand-text">
                <h2 id={titleId} className="mobile-drawer-title">{tx("Workspace")}</h2>
                <span className="mobile-drawer-branch-caption">{branchLabel}</span>
              </div>
            </div>
          </div>

          <nav className="mobile-drawer-nav" aria-label={tx("More Apps & Modules")}>
            {groups.map((group) => (
              <div key={group.label} className="mobile-drawer-nav-section">
                {group.items.map((item) =>
                  item.children && item.children.length > 1 ? (
                    <DrawerGroupRow
                      key={`${item.path}:${item.label}`}
                      group={item}
                      location={location}
                      isParentActive={item.children.some((child) => isNavRouteActive(child.path, location, true))}
                      isOpen={openGroup === item.path}
                      onToggle={() => setOpenGroup((current) => (current === item.path ? null : item.path))}
                      onNavigate={closeDrawer}
                    />
                  ) : (
                    <DrawerLeaf
                      key={`${item.path}:${item.label}`}
                      item={
                        item.children?.length === 1
                          ? { ...item.children[0], module: item.children[0].module || item.module }
                          : item
                      }
                      active={isNavRouteActive(item.children?.length === 1 ? item.children[0].path : item.path, location)}
                      onNavigate={closeDrawer}
                    />
                  )
                )}
              </div>
            ))}
          </nav>

          {confirmLogout ? (
            <div className="mobile-drawer-confirm">
              <p className="mobile-drawer-confirm-title">{tx("Sign Out?")}</p>
              <div className="mobile-drawer-confirm-actions">
                <Button className="flex-1" variant="outline" onClick={() => setConfirmLogout(false)}>
                  {tx("Cancel")}
                </Button>
                <Button className="flex-1" variant="destructive" onClick={handleSignOut}>
                  {tx("Log Out")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mobile-drawer-footer">
              <button
                type="button"
                onClick={() => (canSwitchBranch ? setBranchSheetOpen(true) : closeDrawer())}
                className="mobile-drawer-profile"
                aria-haspopup={canSwitchBranch ? "dialog" : undefined}
                aria-label={canSwitchBranch ? tx("Switch branch") : tx("My Profile")}
              >
                <span className="mobile-drawer-avatar">
                  {avatarUrl ? <img src={avatarUrl} alt="" /> : initials}
                </span>
                <span className="mobile-drawer-identity">
                  <span className="mobile-drawer-identity-name">{displayName}</span>
                  {contact && <span className="mobile-drawer-identity-contact">{contact}</span>}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="mobile-drawer-signout"
                aria-label={tx("Sign out")}
                title={tx("Sign out")}
              >
                <AppIcon aria-hidden="true" className="ri-logout-box-r-line text-lg" />
              </button>
            </div>
          )}
        </dialog>
      </div>

      {open && branchSheetOpen && <BranchSheet onClose={() => setBranchSheetOpen(false)} />}
    </>
  );
});

export default MobileDrawer;
