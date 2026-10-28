import { Link, useLocation } from "react-router-dom";
import { useState, useCallback, useEffect } from "react";
import { useSidebar } from "./SidebarContext";
import { useAuth } from "@/context/AuthContext";
import { isBootstrapAdminEmail, usePermissions } from "@/hooks/usePermissions";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { useTheme } from "@/context/ThemeContext";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";

import { DRAWER_GROUPS as navGroups, type DrawerItem } from "./topbar/constants";

interface NavItemProps {
  item: DrawerItem;
  location: ReturnType<typeof useLocation>;
  isExpanded: boolean;
  activeClass: string;
  inactiveClass: string;
  tooltipClass: string;
  unreadCount: number;
}

function NavItem({ item, location, isExpanded, activeClass, inactiveClass, tooltipClass, unreadCount }: NavItemProps) {
  const itemBasePath = item.path.split("?")[0];
  const isActive = itemBasePath === "/admin"
    ? location.pathname === "/admin"
    : location.pathname === itemBasePath;
  const isNotifications = item.module === "notifications";
  const hasChildren = item.children && item.children.length > 0;

  // Match child active state accounting for ?tab= query params
  const isChildActive = hasChildren && item.children!.some((c) => {
    const [cPath, cQuery] = c.path.split("?");
    if (location.pathname !== cPath) return false;
    if (cQuery) {
      // child has a query string — check it matches exactly
      return location.search === `?${cQuery}`;
    }
    // child has no query — active only when no tab param is present
    return !location.search || location.search === "";
  });
  const [isOpen, setIsOpen] = useState(isChildActive);
  const [hovered, setHovered] = useState(false);

  // Automatically keep open/fixed when a child route is active
  useEffect(() => {
    if (isChildActive) {
      setIsOpen(true);
    }
  }, [isChildActive]);

  if (hasChildren) {
    const showSubmenu = isExpanded ? isOpen : (hovered || isOpen);

    return (
      <div
        className="relative"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Parent row */}
        <div
          onClick={() => setIsOpen((prev) => !prev)}
          className={`flex items-center rounded-lg transition-colors duration-150 px-3 py-2 mx-2 select-none cursor-pointer relative ${
            isChildActive || isActive ? activeClass : inactiveClass
          }`}
        >
          {(isChildActive || isActive) && !isExpanded && (
            <span className="absolute -left-2 top-1.5 bottom-1.5 w-1 bg-[#253C7D] dark:bg-[#29ABE2] rounded-r" />
          )}
      <div className="relative w-5 h-5 flex items-center justify-center shrink-0">
            <i className={`${item.icon} text-lg w-5 h-5 flex items-center justify-center`} />
          </div>
          {isExpanded && (
            <>
              <span className="text-[13px] ml-3 whitespace-nowrap truncate flex-1">{item.label}</span>
              <i className={`ri-arrow-right-s-line text-sm transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} />
            </>
          )}
          {!isExpanded && <span className={tooltipClass}>{item.label}</span>}
        </div>

        {/* Sub-menu: inline when expanded, flyout when collapsed */}
        {showSubmenu && (
          isExpanded ? (
            /* Inline drop-down below parent when sidebar is wide */
            <div className="ml-4 mt-0.5 space-y-0.5">
              {item.children!.map((child) => {
                const [cPath, cQuery] = child.path.split("?");
                const childActive = location.pathname === cPath &&
                  (cQuery ? location.search === `?${cQuery}` : (!location.search || location.search === ""));
                return (
                  <Link
                    key={child.path}
                    to={child.path}
                    className={`flex items-center rounded-lg transition-colors duration-150 px-3 py-1.5 mx-2 select-none ${
                      childActive ? activeClass : inactiveClass
                    }`}
                  >
                    <div className="w-4 h-4 flex items-center justify-center shrink-0">
                      <i className={`${child.icon} text-sm`} />
                    </div>
                    <span className="text-[12px] ml-2.5 whitespace-nowrap truncate">{child.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            /* Flyout panel to the right of icon when sidebar is collapsed */
            <div className="absolute left-full top-0 ml-2 w-56 bg-white dark:bg-slate-900 border border-gray-200/90 dark:border-slate-700 rounded-xl shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100 max-h-[85vh] overflow-y-auto">
              <div className="px-3 pb-1.5 mb-1 border-b border-gray-100 dark:border-slate-800">
                <span className="text-[14px] font-medium text-[#253C7D] dark:text-[#29ABE2] tracking-wide">{item.label}</span>
              </div>
              {item.children!.map((child) => {
                const [cPath, cQuery] = child.path.split("?");
                const childActive = location.pathname === cPath &&
                  (cQuery ? location.search === `?${cQuery}` : (!location.search || location.search === ""));
                return (
                  <Link
                    key={child.path}
                    to={child.path}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors duration-150 ${
                      childActive ? "text-[#253C7D] dark:text-[#29ABE2] font-semibold bg-[#253C7D]/8 dark:bg-[#29ABE2]/15" : "text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <i className={`${child.icon} text-base shrink-0 ${childActive ? "text-[#253C7D] dark:text-[#29ABE2]" : "text-gray-400 dark:text-slate-400"}`} />
                    <span>{child.label}</span>
                  </Link>
                );
              })}
            </div>
          )
        )}
      </div>
    );
  }

  return (
    <Link
      to={item.path}
      className={`flex items-center rounded-lg transition-colors duration-150 group relative px-3 py-2 mx-2 select-none ${
        isActive ? activeClass : inactiveClass
      }`}
    >
      {isActive && !isExpanded && (
        <span className="absolute -left-2 top-1.5 bottom-1.5 w-1 bg-[#253C7D] dark:bg-[#29ABE2] rounded-r" />
      )}
      <div className="relative w-5 h-5 flex items-center justify-center shrink-0">
        <i className={`${item.icon} text-lg w-5 h-5 flex items-center justify-center`} />
        {isNotifications && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1.5 min-w-3.5 h-3.5 px-1 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </div>
      {isExpanded && <span className="text-[13px] ml-3 whitespace-nowrap truncate">{item.label}</span>}
      {!isExpanded && <span className={tooltipClass}>{item.label}</span>}
    </Link>
  );
}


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
            return {
              ...i,
              children: i.children.filter((c) => can(c.module || i.module)),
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

      {/* User */}
      <div className={`shrink-0 border-t ${borderClass} px-3 py-4`}>
        <Link
          to="/profile"
          className={`flex items-center gap-3 rounded-lg transition-all duration-200 p-1.5 -m-1.5 ${isExpanded ? "px-2" : "justify-center"} ${
            isDark ? "hover:bg-white/5" : "hover:bg-gray-100"
          }`}
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt={displayName} className={`w-9 h-9 rounded-lg object-cover shrink-0 border ${borderClass}`} />
          ) : (
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-[12px] font-bold shrink-0 border ${
              isDark ? "bg-white/10 text-white border-white/10" : "bg-[#253C7D]/10 text-[#253C7D] border-[#253C7D]/15"
            }`}>
              {initials}
            </div>
          )}
          {isExpanded && (
            <div className="min-w-0">
              <p className={`text-[13px] font-semibold truncate ${isDark ? "text-white" : "text-gray-900"}`}>{displayName}</p>
              {role?.name ? (
                <span className={`inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded truncate max-w-full ${
                  isDark ? "bg-white/10 text-gray-300" : "bg-gray-100 text-gray-600"
                }`}>
                  {role.name}
                </span>
              ) : (
                <p className="text-[11px] text-gray-500 truncate">{user?.email}</p>
              )}
            </div>
          )}
        </Link>
      </div>

      {/* Theme toggle & Collapse */}
      <div className={`shrink-0 flex items-center justify-between border-t ${borderClass} px-3 py-2`}>
        <button
          onClick={toggleTheme}
          className={`flex items-center gap-2 p-2 rounded-lg transition-colors cursor-pointer ${
            isDark ? "text-gray-400 hover:text-white hover:bg-white/10" : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
          } ${!isExpanded ? "w-full justify-center" : ""}`}
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDark ? <i className="ri-sun-line text-lg text-amber-400" /> : <i className="ri-moon-line text-lg text-gray-500" />}
          {isExpanded && <span className="text-[12px] font-medium">{isDark ? "Light Mode" : "Dark Mode"}</span>}
        </button>
        {isExpanded && (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              isDark ? "text-gray-400 hover:text-white hover:bg-white/10" : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
            }`}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <i className={`${collapsed ? "ri-arrow-right-s-line" : "ri-arrow-left-s-line"} text-lg`} />
          </button>
        )}
      </div>
    </aside>
  );
}
