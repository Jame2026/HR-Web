import { Link, useLocation } from "react-router-dom";
import { useState, useCallback } from "react";
import { useSidebar } from "./SidebarContext";
import { useAuth } from "@/features/auth";
import { isBootstrapAdminEmail, usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useUnreadNotifications } from "@/features/notifications-announcements";
import { useTheme } from "@/app/providers/ThemeContext";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { DRAWER_GROUPS as navGroups } from "./topbar/constants";
import { NavItem } from "./sidebar/NavItem";
import { SidebarFooter } from "./sidebar/SidebarFooter";

export default function Sidebar() {
  const location = useLocation();
  const { collapsed, setCollapsed } = useSidebar();
  const { user } = useAuth();
  const { can, isAdmin, isBranchAdmin, role } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const canOpenRecycleBin = isAdmin || isBranchAdmin || isBootstrapAdminEmail(user?.email);
  const [hovered, setHovered] = useState(false);
  const { unreadCount } = useUnreadNotifications();
  const { isDark, toggleTheme } = useTheme();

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
  const displayName =
    (myEmployee && (myEmployee.display_name?.trim() || myEmployee.full_name?.trim() || formatKhmerFullName(myEmployee))) ||
    (user?.user_metadata?.display_name as string) ||
    user?.email?.split("@")[0] ||
    "HR Admin";
  const initials = displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  const avatarUrl = myEmployee?.avatar_url || undefined;

  const handleMouseEnter = useCallback(() => setHovered(true), []);
  const handleMouseLeave = useCallback(() => setHovered(false), []);

  const activeClass = isDark ? "bg-[#29ABE2]/20 text-[#29ABE2]" : "bg-[#253C7D]/10 text-[#253C7D] font-semibold";
  const inactiveClass = isDark ? "text-gray-400 hover:bg-white/5 hover:text-white" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900";
  const tooltipClass = "absolute left-full ml-3 px-2.5 py-1 bg-gray-800 text-white text-[11px] rounded-md opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 transition-opacity shadow-lg border border-gray-700";
  const borderClass = isDark ? "border-white/10" : "border-gray-200";

  return (
    <aside
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`hidden lg:flex flex-col h-screen fixed left-0 top-0 z-50 transition-all duration-300 ease-in-out ${
        isDark ? "bg-[#1A1A1A]" : `bg-white border-r ${borderClass} shadow-sm`
      } ${isExpanded ? "w-[260px]" : "w-[64px]"}`}
    >
      {/* Logo */}
      <div className={`flex items-center shrink-0 transition-all duration-300 ${isExpanded ? "justify-start px-5 pt-6 pb-4" : "justify-center pt-5 pb-3"}`}>
        <Link to="/self-service" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg p-0.5 flex items-center justify-center shadow-xs border border-gray-200/80 dark:border-white/20 shrink-0 bg-white">
            <img src="/logo-mark.png" alt="HRM_OPS Logo" className="w-full h-full object-contain" />
          </div>
          {isExpanded && (
            <span className={`text-[13px] font-semibold tracking-wide whitespace-nowrap ${isDark ? "text-white" : "text-gray-900"}`}>
              HRM_OPS
            </span>
          )}
        </Link>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-2 space-y-5 min-h-0">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            {isExpanded && (
              <span className={`text-[10px] font-medium uppercase tracking-wider px-4 mb-1.5 block ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                {group.label}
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
              className={`flex items-center rounded-lg transition-colors duration-150 group relative px-3 py-2 select-none ${
                location.pathname === "/recycle-bin" ? activeClass : inactiveClass
              }`}
            >
              <div className="w-5 h-5 flex items-center justify-center shrink-0">
                <i className="ri-delete-bin-6-line text-lg w-5 h-5 flex items-center justify-center" />
              </div>
              {isExpanded && <span className="text-[13px] ml-3 whitespace-nowrap truncate">Recycle Bin</span>}
              {!isExpanded && <span className={tooltipClass}>Recycle Bin</span>}
            </Link>
          </div>
        )}
      </div>

      <SidebarFooter
        isDark={isDark}
        borderClass={borderClass}
        isExpanded={isExpanded}
        avatarUrl={avatarUrl}
        displayName={displayName}
        initials={initials}
        roleName={role?.name}
        userEmail={user?.email}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        toggleTheme={toggleTheme}
      />
    </aside>
  );
}
