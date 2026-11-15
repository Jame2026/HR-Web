import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useSidebar } from "./SidebarContext";
import { useAuth, isBootstrapAdminEmail, usePermissions } from "@/features/auth";
import { useUnreadNotifications } from "@/features/notifications-announcements";
import { DRAWER_GROUPS as navGroups } from "./topbar/constants";
import { NavItem } from "./sidebar/NavItem";
import { SidebarFooter } from "./sidebar/SidebarFooter";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { useSidebarHover } from "./sidebar/useSidebarHover";

export default function Sidebar() {
  const tx = useUiText();
  const location = useLocation();
  const { collapsed, toggle } = useSidebar();
  const { user, logout } = useAuth();
  const { employee } = useMyEmployee();
  const navigate = useNavigate();
  const { can, isAdmin, isBranchAdmin } = usePermissions();
  const canOpenRecycleBin = isAdmin || isBranchAdmin || isBootstrapAdminEmail(user?.email);
  const [signingOut, setSigningOut] = useState(false);
  const { hovered, ...hoverHandlers } = useSidebarHover();
  const { unreadCount } = useUnreadNotifications();

  const visibleGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items
        .filter((item) => item.module !== "notifications")
        .map((i) => {
          if (i.children) {
            const allowed = i.children.filter((c) => can(c.module || i.module));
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
    .filter((g) => g.items.length > 0);

  const isExpanded = !collapsed || hovered;
  const displayName = employee?.display_name?.trim() || employee?.full_name?.trim() ||
    (employee ? formatKhmerFullName(employee) : "") || user?.user_metadata?.display_name || user?.email?.split("@")[0] || tx("Employee");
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
              {group.items.map((item) => <NavItem key={item.path} item={item} location={location} isExpanded={isExpanded} unreadCount={unreadCount} />)}
            </div>
          </div>
        ))}
        {canOpenRecycleBin && <NavItem item={{ path: "/recycle-bin", label: "Recycle Bin", icon: "ri-delete-bin-6-line", module: "admin" }} location={location} isExpanded={isExpanded} unreadCount={0} />}
      </nav>
      <SidebarFooter isExpanded={isExpanded} displayName={displayName} avatarUrl={employee?.avatar_url} userEmail={user?.email} canNotifications={can("notifications")} unreadCount={unreadCount} signingOut={signingOut} onSignOut={() => { void handleSignOut(); }} />
    </aside>
  );
}
