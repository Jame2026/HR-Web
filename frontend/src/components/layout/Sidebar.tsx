import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLayoutEffect, useState } from "react";
import { SIDEBAR_WIDTH, useSidebar } from "./SidebarContext";
import { useAuth, isBootstrapAdminEmail, usePermissions } from "@/features/auth";
import { DRAWER_GROUPS as navGroups } from "./topbar/constants";
import { NavItem } from "./sidebar/NavItem";
import { SidebarFooter } from "./sidebar/SidebarFooter";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { assetNavigationItems } from "@/features/it-assets-tools/it/assetNavigationItems";
import { useSidebarHover } from "./sidebar/useSidebarHover";

const getAssetGroup = (canManage: boolean, isEmployee: boolean) => ({
  path: "/assets",
  label: "Assets",
  icon: "ri-computer-line",
  module: "assets",
  children: isEmployee ? undefined : assetNavigationItems
    .filter((item) => canManage || !item.manageOnly)
    .map(({ key, label, icon, action }) => ({ path: `/assets?tab=${key}${action ? `&action=${action}` : ""}`, label, icon })),
});

export default function Sidebar() {
  const tx = useUiText();
  const location = useLocation();
  const { collapsed, toggle } = useSidebar();
  const { user, logout } = useAuth();
  const { employee } = useMyEmployee();
  const avatarUrl = useStorageImage(employee?.avatar_url);
  const navigate = useNavigate();
  const { can, isAdmin, isBranchAdmin, isSuperAdmin, isChairperson, isEmployee, loading: permissionsLoading } = usePermissions();
  const canOpenRecycleBin = isAdmin || isBranchAdmin || isBootstrapAdminEmail(user?.email);
  const [signingOut, setSigningOut] = useState(false);
  const { hovered, ...hoverHandlers } = useSidebarHover();

  const showAssetGroup = can("assets");
  const canManageAssets = !permissionsLoading && !isEmployee && !isChairperson && can("assets");
  const assetGroup = getAssetGroup(canManageAssets, isEmployee);
  const baseGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items
        .filter((item) => item.module !== "notifications")
        .map((i) => {
          if (i.children) {
            const allowed = i.children.filter((c) => {
              if (showAssetGroup && c.path === "/assets") return false;
              if (c.path === "/admin/approval-flows") return isSuperAdmin;
              return c.path === "/recycle-bin" ? canOpenRecycleBin : can(c.module || i.module);
            });
            // If only 1 child has permission, do not display dropdown — flatten to that single item
            if (allowed.length === 1) {
              const onlyChild = allowed[0];
              return {
                path: onlyChild.path,
                label: onlyChild.label,
                icon: onlyChild.icon || i.icon,
                module: onlyChild.module || i.module,
                sublabel: i.sublabel,
              };
            }
            return {
              ...i,
              children: allowed,
            };
          }
          return i;
        })
        .filter((i) => {
          if (i.children) {
            return i.children.length > 0;
          }
          return can(i.module);
        }),
    }))
    .filter((g) => g.items.length > 0 || (g.label === "Operations" && showAssetGroup));

  const visibleGroups = showAssetGroup
    ? baseGroups.flatMap((g) =>
        g.label === "Operations"
          ? [...(g.items.length ? [g] : []), { label: "Assets", items: [assetGroup] }]
          : [g],
      )
    : baseGroups;

  const isExpanded = !collapsed || hovered;

  // Pages and portaled panels inherit the same width before the browser paints.
  useLayoutEffect(() => {
    const width = isExpanded ? SIDEBAR_WIDTH.expanded : SIDEBAR_WIDTH.collapsed;
    document.body.style.setProperty("--sidebar-width", `${width}px`);
    return () => { document.body.style.removeProperty("--sidebar-width"); };
  }, [isExpanded]);
  const displayName = (employee && formatKhmerFullName(employee)) || user?.user_metadata?.display_name || user?.email?.split("@")[0] || tx("Employee");
  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <aside
      id="workspace-sidebar"
      className="desktop-sidebar workspace-sidebar"
      data-expanded={isExpanded}
      aria-label={tx("Workspace")}
      {...hoverHandlers}
    >
      <button type="button" className="sidebar-edge-toggle" onClick={toggle} aria-expanded={isExpanded} aria-controls="sidebar-navigation" aria-label={tx(collapsed ? "Expand sidebar" : "Collapse sidebar")} title={tx(collapsed ? "Expand sidebar" : "Collapse sidebar")}>
        <AppIcon aria-hidden="true" className={`${collapsed ? "ri-arrow-right-s-line" : "ri-arrow-left-s-line"} text-lg`} />
      </button>
      <div className="sidebar-brand">
        <Link to="/self-service" aria-label={tx("Self-Service")} className="sidebar-brand-link">
          <img src="/logo-mark.png" alt="HRM_OPS" />
          {isExpanded && <span>HRM <span className="font-normal text-muted-foreground">{tx("Workspace")}</span></span>}
        </Link>
      </div>
      <nav id="sidebar-navigation" className="sidebar-navigation" aria-label={tx("Workspace")}>
        {visibleGroups.map((group) => (
          <div className="sidebar-nav-group" key={group.label}>
            {isExpanded && <p className="sidebar-group-label">{tx(group.label)}</p>}
            <div className="sidebar-nav-rows">
              {group.items.map((item) => <NavItem key={item.path} item={item} location={location} isExpanded={isExpanded} unreadCount={0} />)}
            </div>
          </div>
        ))}
        {can("settings") && <NavItem item={{ path: "/settings", label: "Settings", icon: "ri-settings-3-line", module: "settings" }} location={location} isExpanded={isExpanded} unreadCount={0} />}
      </nav>
      <SidebarFooter isExpanded={isExpanded} displayName={displayName} avatarUrl={avatarUrl} userEmail={user?.email} signingOut={signingOut} onSignOut={() => { void handleSignOut(); }} />
    </aside>
  );
}
