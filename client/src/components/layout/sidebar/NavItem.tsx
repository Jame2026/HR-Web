import { Link, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import type { DrawerItem } from "../topbar/constants";

export interface NavItemProps {
  item: DrawerItem;
  location: ReturnType<typeof useLocation>;
  isExpanded: boolean;
  activeClass: string;
  inactiveClass: string;
  tooltipClass: string;
  unreadCount: number;
}

export function NavItem({
  item,
  location,
  isExpanded,
  activeClass,
  inactiveClass,
  tooltipClass,
  unreadCount,
}: NavItemProps) {
  // If item has exactly 1 child, flatten to that single child
  const effectiveItem =
    item.children && item.children.length === 1
      ? {
          ...item.children[0],
          module: item.children[0].module || item.module,
          sublabel: item.sublabel,
        }
      : item;

  const itemBasePath = effectiveItem.path.split("?")[0];
  const isWorkingOutsideFlow =
    location.pathname === "/working-outside/create" ||
    location.pathname === "/working-outside/request";
  const isActive =
    itemBasePath === "/admin"
      ? location.pathname === "/admin"
      : location.pathname === itemBasePath;
  const isNotifications = effectiveItem.module === "notifications";
  const hasChildren = Boolean(
    effectiveItem.children && effectiveItem.children.length > 1
  );

  const isChildActive =
    hasChildren &&
    effectiveItem.children!.some((c) => {
      const [cPath, cQuery] = c.path.split("?");
      if (cPath === "/missions" && cQuery === "tab=working-outside" && isWorkingOutsideFlow) return true;
      if (location.pathname !== cPath) return false;
      if (cQuery) {
        return location.search === `?${cQuery}`;
      }
      return !location.search || location.search === "";
    });

  const [isOpen, setIsOpen] = useState(isChildActive);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (isChildActive) {
      setIsOpen(true);
    }
  }, [isChildActive]);

  if (hasChildren) {
    const showSubmenu = isExpanded ? isOpen : hovered || isOpen;

    return (
      <div
        className="relative"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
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
            <i
              className={`${effectiveItem.icon} text-lg w-5 h-5 flex items-center justify-center`}
            />
          </div>
          {isExpanded && (
            <>
              <span className="text-[13px] ml-3 whitespace-nowrap truncate flex-1">
                {effectiveItem.label}
              </span>
              <i
                className={`ri-arrow-right-s-line text-sm transition-transform duration-200 ${
                  isOpen ? "rotate-90" : ""
                }`}
              />
            </>
          )}
          {!isExpanded && (
            <span className={tooltipClass}>{effectiveItem.label}</span>
          )}
        </div>

        {showSubmenu &&
          (isExpanded ? (
            <div className="ml-4 mt-0.5 space-y-0.5">
              {effectiveItem.children!.map((child) => {
                const [cPath, cQuery] = child.path.split("?");
                const childActive =
                  (cPath === "/missions" && cQuery === "tab=working-outside" && isWorkingOutsideFlow) ||
                  (location.pathname === cPath &&
                  (cQuery
                    ? location.search === `?${cQuery}`
                    : !location.search || location.search === ""));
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
                    <span className="text-[12px] ml-2.5 whitespace-nowrap truncate">
                      {child.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="absolute left-full top-0 ml-2 w-56 bg-white dark:bg-slate-900 border border-gray-200/90 dark:border-slate-700 rounded-xl shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100 max-h-[85vh] overflow-y-auto">
              <div className="px-3 pb-1.5 mb-1 border-b border-gray-100 dark:border-slate-800">
                <span className="text-[14px] font-medium text-[#253C7D] dark:text-[#29ABE2] tracking-wide">
                  {effectiveItem.label}
                </span>
              </div>
              {effectiveItem.children!.map((child) => {
                const [cPath, cQuery] = child.path.split("?");
                const childActive =
                  (cPath === "/missions" && cQuery === "tab=working-outside" && isWorkingOutsideFlow) ||
                  (location.pathname === cPath &&
                  (cQuery
                    ? location.search === `?${cQuery}`
                    : !location.search || location.search === ""));
                return (
                  <Link
                    key={child.path}
                    to={child.path}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors duration-150 ${
                      childActive
                        ? "text-[#253C7D] dark:text-[#29ABE2] font-semibold bg-[#253C7D]/8 dark:bg-[#29ABE2]/15"
                        : "text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <i
                      className={`${child.icon} text-base shrink-0 ${
                        childActive
                          ? "text-[#253C7D] dark:text-[#29ABE2]"
                          : "text-gray-400 dark:text-slate-400"
                      }`}
                    />
                    <span>{child.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
      </div>
    );
  }

  return (
    <Link
      to={effectiveItem.path}
      className={`flex items-center rounded-lg transition-colors duration-150 group relative px-3 py-2 mx-2 select-none ${
        isActive ? activeClass : inactiveClass
      }`}
    >
      {isActive && !isExpanded && (
        <span className="absolute -left-2 top-1.5 bottom-1.5 w-1 bg-[#253C7D] dark:bg-[#29ABE2] rounded-r" />
      )}
      <div className="relative w-5 h-5 flex items-center justify-center shrink-0">
        <i
          className={`${effectiveItem.icon} text-lg w-5 h-5 flex items-center justify-center`}
        />
        {isNotifications && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1.5 min-w-3.5 h-3.5 px-1 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </div>
      {isExpanded && (
        <span className="text-[13px] ml-3 whitespace-nowrap truncate">
          {effectiveItem.label}
        </span>
      )}
      {!isExpanded && (
        <span className={tooltipClass}>{effectiveItem.label}</span>
      )}
    </Link>
  );
}

