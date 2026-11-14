import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation } from "react-router-dom";
import { useState, useCallback } from "react";
import { useSidebar } from "./SidebarContext";
import { useAuth, isBootstrapAdminEmail, usePermissions } from "@/features/auth";
import { useUnreadNotifications } from "@/features/notifications-announcements";
import { DRAWER_GROUPS as navGroups } from "./topbar/constants";
import { NavItem } from "./sidebar/NavItem";

export default function Sidebar() {
  const $ui = useAppUiText();
  const tx = useUiText();
  const location = useLocation();
  const { collapsed } = useSidebar();
  const { user } = useAuth();
  const { can, isAdmin, isBranchAdmin } = usePermissions();
  const canOpenRecycleBin = isAdmin || isBranchAdmin || isBootstrapAdminEmail(user?.email);
  const [hovered, setHovered] = useState(false);
  const { unreadCount } = useUnreadNotifications();

  const visibleGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items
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
  const handleMouseEnter = useCallback(() => setHovered(true), []);
  const handleMouseLeave = useCallback(() => setHovered(false), []);

  const activeClass = "bg-accent text-accent-foreground ring-1 ring-primary/10 font-semibold";
  const inactiveClass = "text-muted-foreground hover:bg-accent hover:text-foreground";
  const tooltipClass = "absolute left-full ml-3 px-2.5 py-1 bg-gray-800 text-white text-[11px] rounded-sm opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 transition-opacity shadow-lg border border-gray-700";
  const borderClass = "border-border";

  return (
    <aside
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`desktop-sidebar flex flex-col h-screen fixed left-0 top-0 z-50 transition-all duration-300 ease-in-out bg-card border-r shadow-[1px_0_12px_-8px_hsl(var(--foreground)/0.15)] ${borderClass} ${isExpanded ? "w-[260px]" : "w-[64px]"}`}
    >
      {/* Logo */}
      <div className={`flex items-center shrink-0 transition-all duration-300 ${isExpanded ? "justify-start px-5 pt-6 pb-4" : "justify-center pt-5 pb-3"}`}>
        <Link to="/self-service" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-sm p-0.5 flex items-center justify-center shadow-xs border border-border shrink-0 bg-card">
            <img src="/logo-mark.png" alt="HRM_OPS Logo" className="w-full h-full object-contain" />
          </div>
          {isExpanded && (
            <span className="text-[13px] font-semibold tracking-wide whitespace-nowrap text-card-foreground">
              HRM<span className="ml-1 font-normal text-muted-foreground">{tx("Workspace")}</span>
            </span>
          )}
        </Link>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-2 space-y-5 min-h-0">
        {visibleGroups.map((group) => (
          <div key={tx(group.label)}>
            {isExpanded && (
              <span className="text-[10px] font-medium uppercase tracking-wider px-4 mb-1.5 block text-muted-foreground">
                {tx(group.label)}
              </span>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavItem
                  key={item.path}
                  item={item}
                  location={location}
                  isExpanded={isExpanded}
                  activeClass={activeClass}
                  inactiveClass={inactiveClass}
                  tooltipClass={tooltipClass}
                  unreadCount={unreadCount}
                />
              ))}
            </div>
          </div>
        ))}

        {/* Recycle Bin */}
        {canOpenRecycleBin && (
          <div className="mx-2">
            <Link
              to="/recycle-bin"
              className={`flex items-center rounded-sm transition-colors duration-150 group relative px-3 py-2 select-none ${
                location.pathname === "/recycle-bin" ? activeClass : inactiveClass
              }`}
            >
              <div className="w-5 h-5 flex items-center justify-center shrink-0">
                <AppIcon className="ri-delete-bin-6-line text-lg w-5 h-5 flex items-center justify-center" />
              </div>
              {isExpanded && <span className="text-[13px] ml-3 whitespace-nowrap truncate">{tx("Recycle Bin")}</span>}
              {!isExpanded && <span className={tooltipClass}>{tx("Recycle Bin")}</span>}
            </Link>
          </div>
        )}
      </div>


    </aside>
  );
}
