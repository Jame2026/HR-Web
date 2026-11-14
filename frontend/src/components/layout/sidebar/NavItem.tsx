import { Link, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import type { DrawerItem } from "../topbar/constants";

type DrawerChild = NonNullable<DrawerItem["children"]>[number];
type RouterLocation = ReturnType<typeof useLocation>;

export interface NavItemProps {
  readonly item: DrawerItem;
  readonly location: RouterLocation;
  readonly isExpanded: boolean;
  readonly activeClass: string;
  readonly inactiveClass: string;
  readonly tooltipClass: string;
  readonly unreadCount: number;
}

interface NavChildLinkProps {
  readonly child: DrawerChild;
  readonly location: RouterLocation;
  readonly isWorkingOutsideFlow: boolean;
  readonly isExpanded: boolean;
  readonly activeClass: string;
  readonly inactiveClass: string;
  readonly onSelect?: () => void;
}

interface NavItemWithChildrenProps {
  readonly item: DrawerItem;
  readonly childItems: DrawerChild[];
  readonly location: RouterLocation;
  readonly isWorkingOutsideFlow: boolean;
  readonly isActive: boolean;
  readonly isChildActive: boolean;
  readonly isExpanded: boolean;
  readonly activeClass: string;
  readonly inactiveClass: string;
  readonly tooltipClass: string;
}

function isChildRouteActive(
  child: DrawerChild,
  location: RouterLocation,
  isWorkingOutsideFlow: boolean
): boolean {
  const [childPath, childQuery] = child.path.split("?");
  if (childPath === "/missions" && childQuery === "tab=working-outside" && isWorkingOutsideFlow) {
    return true;
  }
  if (location.pathname !== childPath) return false;
  return childQuery ? location.search === `?${childQuery}` : !location.search;
}

function NavChildLink({
  child,
  location,
  isWorkingOutsideFlow,
  isExpanded,
  activeClass,
  inactiveClass,
  onSelect,
}: NavChildLinkProps) {
  const childActive = isChildRouteActive(child, location, isWorkingOutsideFlow);

  if (isExpanded) {
    return (
      <Link
        to={child.path}
        aria-current={childActive ? "page" : undefined}
        className={`flex items-center rounded-lg transition-colors duration-150 px-3 py-1.5 mx-2 select-none ${
          childActive ? activeClass : inactiveClass
        }`}
      >
        <div className="w-4 h-4 flex items-center justify-center shrink-0">
          <i aria-hidden="true" className={`${child.icon} text-sm`} />
        </div>
        <span className="text-[12px] ml-2.5 whitespace-nowrap truncate">
          {child.label}
        </span>
      </Link>
    );
  }

  return (
    <Link
      to={child.path}
      onClick={onSelect}
      aria-current={childActive ? "page" : undefined}
      className={`flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors duration-150 ${
        childActive
          ? "text-[#253C7D] dark:text-[#29ABE2] font-semibold bg-[#253C7D]/8 dark:bg-[#29ABE2]/15"
          : "text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      <i
        aria-hidden="true"
        className={`${child.icon} text-base shrink-0 ${
          childActive
            ? "text-[#253C7D] dark:text-[#29ABE2]"
            : "text-gray-400 dark:text-slate-400"
        }`}
      />
      <span>{child.label}</span>
    </Link>
  );
}

function NavItemWithChildren({
  item,
  childItems,
  location,
  isWorkingOutsideFlow,
  isActive,
  isChildActive,
  isExpanded,
  activeClass,
  inactiveClass,
  tooltipClass,
}: NavItemWithChildrenProps) {
  const children = childItems;
  const [isOpen, setIsOpen] = useState(isChildActive);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (isChildActive) {
      setIsOpen(true);
    }
  }, [isChildActive]);

  const showSubmenu = isExpanded ? isOpen : hovered || isOpen;
  const navActive = isChildActive || isActive;

  return (
    <div
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={showSubmenu}
        aria-label={isExpanded ? undefined : item.label}
        className={`flex items-center rounded-lg transition-colors duration-150 px-3 py-2 mx-2 select-none cursor-pointer relative text-left ${
          navActive ? activeClass : inactiveClass
        }`}
      >
        {navActive && !isExpanded && (
          <span aria-hidden="true" className="absolute -left-2 top-1.5 bottom-1.5 w-1 bg-[#253C7D] dark:bg-[#29ABE2] rounded-r" />
        )}
        <span className="relative w-5 h-5 flex items-center justify-center shrink-0">
          <i
            aria-hidden="true"
            className={`${item.icon} text-lg w-5 h-5 flex items-center justify-center`}
          />
        </span>
        {isExpanded && (
          <>
            <span className="text-[13px] ml-3 whitespace-nowrap truncate flex-1">
              {item.label}
            </span>
            <i
              aria-hidden="true"
              className={`ri-arrow-right-s-line text-sm transition-transform duration-200 ${
                isOpen ? "rotate-90" : ""
              }`}
            />
          </>
        )}
        {!isExpanded && <span className={tooltipClass}>{item.label}</span>}
      </button>

      {showSubmenu &&
        (isExpanded ? (
          <div className="ml-4 mt-0.5 space-y-0.5">
            {children.map((child) => (
              <NavChildLink
                key={child.path}
                child={child}
                location={location}
                isWorkingOutsideFlow={isWorkingOutsideFlow}
                isExpanded
                activeClass={activeClass}
                inactiveClass={inactiveClass}
              />
            ))}
          </div>
        ) : (
          <div className="absolute left-full top-0 ml-2 w-56 bg-white dark:bg-slate-900 border border-gray-200/90 dark:border-slate-700 rounded-xl shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100 max-h-[85vh] overflow-y-auto">
            <div className="px-3 pb-1.5 mb-1 border-b border-gray-100 dark:border-slate-800">
              <span className="text-[14px] font-medium text-[#253C7D] dark:text-[#29ABE2] tracking-wide">
                {item.label}
              </span>
            </div>
            {children.map((child) => (
              <NavChildLink
                key={child.path}
                child={child}
                location={location}
                isWorkingOutsideFlow={isWorkingOutsideFlow}
                isExpanded={false}
                activeClass={activeClass}
                inactiveClass={inactiveClass}
                onSelect={() => setIsOpen(false)}
              />
            ))}
          </div>
        ))}
    </div>
  );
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
  const effectiveItem =
    item.children?.length === 1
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
  const childItems = effectiveItem.children ?? [];
  const hasChildren = childItems.length > 1;
  const isChildActive =
    hasChildren &&
    childItems.some((child) => isChildRouteActive(child, location, isWorkingOutsideFlow));

  if (hasChildren) {
    return (
      <NavItemWithChildren
        item={effectiveItem}
        childItems={childItems}
        location={location}
        isWorkingOutsideFlow={isWorkingOutsideFlow}
        isActive={isActive}
        isChildActive={isChildActive}
        isExpanded={isExpanded}
        activeClass={activeClass}
        inactiveClass={inactiveClass}
        tooltipClass={tooltipClass}
      />
    );
  }

  return (
    <Link
      to={effectiveItem.path}
      aria-current={isActive ? "page" : undefined}
      className={`flex items-center rounded-lg transition-colors duration-150 group relative px-3 py-2 mx-2 select-none ${
        isActive ? activeClass : inactiveClass
      }`}
    >
      {isActive && !isExpanded && (
        <span aria-hidden="true" className="absolute -left-2 top-1.5 bottom-1.5 w-1 bg-[#253C7D] dark:bg-[#29ABE2] rounded-r" />
      )}
      <span className="relative w-5 h-5 flex items-center justify-center shrink-0">
        <i
          aria-hidden="true"
          className={`${effectiveItem.icon} text-lg w-5 h-5 flex items-center justify-center`}
        />
        {isNotifications && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1.5 min-w-3.5 h-3.5 px-1 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </span>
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
