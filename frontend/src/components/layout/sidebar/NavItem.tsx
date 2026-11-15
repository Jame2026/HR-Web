import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, type Location } from "react-router-dom";
import { useState, useEffect, useId } from "react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel } from "@/shared/components/ui/dropdown-menu";
import type { DrawerItem } from "../topbar/constants";
import { isNavRouteActive } from "./navigation";

type DrawerChild = NonNullable<DrawerItem["children"]>[number];

interface NavItemProps {
  item: DrawerItem;
  location: Location;
  isExpanded: boolean;
  unreadCount: number;
  onNavigate?: () => void;
}

function NavGroup({ item, location, isExpanded, onNavigate }: Omit<NavItemProps, "unreadCount">) {
  const tx = useUiText();
  const children = item.children || [];
  const active = children.some((child) => isNavRouteActive(child.path, location, true));
  const [open, setOpen] = useState(active);
  const submenuId = useId();

  useEffect(() => { if (active) setOpen(true); }, [active]);

  const content = <>
    <AppIcon aria-hidden="true" className={`${item.icon} sidebar-item-icon`} />
    {isExpanded && <>
      <span className="sidebar-item-label">{tx(item.label)}</span>
      <AppIcon aria-hidden="true" className={`ri-arrow-down-s-line sidebar-chevron ${open ? "is-open" : ""}`} />
    </>}
  </>;

  if (!isExpanded) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="sidebar-nav-item" data-active={active} aria-label={tx(item.label)} title={tx(item.label)}>{content}</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start" sideOffset={16} className="sidebar-flyout z-[60] w-64 rounded-xl p-2">
          <DropdownMenuLabel>{tx(item.label)}</DropdownMenuLabel>
          {children.map((child) => (
            <DropdownMenuItem key={child.path} asChild>
              <Link to={child.path} onClick={onNavigate} aria-current={isNavRouteActive(child.path, location, true) ? "page" : undefined} className="sidebar-flyout-link min-h-11 rounded-lg">
                {tx(child.label)}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => setOpen((value) => !value)} className="sidebar-nav-item" data-active={active} aria-expanded={open} aria-controls={submenuId}>
        {content}
      </button>
      <div id={submenuId} className="sidebar-subnav" data-open={open} aria-hidden={!open} inert={!open}>
        <div className="sidebar-subnav-inner">
          <div className="sidebar-subnav-links">
            {children.map((child: DrawerChild) => (
              <Link key={child.path} to={child.path} onClick={onNavigate} className="sidebar-child-link" aria-current={isNavRouteActive(child.path, location, true) ? "page" : undefined}>
                {tx(child.label)}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NavItem({ item, location, isExpanded, unreadCount, onNavigate }: NavItemProps) {
  const tx = useUiText();
  const effective: DrawerItem = item.children?.length === 1 ? { ...item.children[0], module: item.children[0].module || item.module } : item;
  if (effective.children && effective.children.length > 1) return <NavGroup item={effective} location={location} isExpanded={isExpanded} onNavigate={onNavigate} />;
  const active = isNavRouteActive(effective.path, location);
  return (
    <Link to={effective.path} onClick={onNavigate} className="sidebar-nav-item" aria-current={active ? "page" : undefined} aria-label={tx(effective.label)} title={!isExpanded ? tx(effective.label) : undefined}>
      <span className="sidebar-icon-wrap">
        <AppIcon aria-hidden="true" className={`${effective.icon} sidebar-item-icon`} />
        {effective.module === "notifications" && unreadCount > 0 && <span className="sidebar-unread">{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </span>
      {isExpanded && <span className="sidebar-item-label">{tx(effective.label)}</span>}
    </Link>
  );
}
