import type { CSSProperties } from "react";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMobileNavGesture } from "./useMobileNavGesture";
import { usePermissions } from "@/features/auth";

export default function BottomNav() {
  const tx = useUiText();
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const currentTab = new URLSearchParams(location.search).get("tab");

  // One source of truth: every tab's active flag is derived from the current
  // route only. The centre tab is always "Home" (never "Check In"); punch
  // actions live on the Home dashboard, not in the dock.
  const items = [
    {
      id: "attendance",
      path: "/self-service?tab=attendance",
      label: "My Attendance",
      shortLabel: "Attendance",
      icon: "ri-fingerprint-line",
      activeIcon: "ri-fingerprint-fill",
      visible: true,
      active: location.pathname === "/self-service" && currentTab === "attendance",
    },
    {
      id: "working-outside",
      path: "/working-outside",
      label: "Working Outside",
      shortLabel: "Outside",
      icon: "ri-map-pin-time-line",
      activeIcon: "ri-map-pin-time-line",
      visible: can("working-outside"),
      active: location.pathname.startsWith("/working-outside"),
    },
    {
      id: "home",
      path: can("self-service") ? "/self-service" : "/dashboard",
      label: "Home",
      shortLabel: "Home",
      icon: "ri-home-5-line",
      activeIcon: "ri-home-5-fill",
      visible: true,
      active:
        location.pathname.startsWith("/dashboard") ||
        (location.pathname === "/self-service" && !currentTab),
    },
    {
      id: "leave",
      path: "/leave",
      label: "My Leave",
      shortLabel: "Leave",
      icon: "ri-calendar-line",
      activeIcon: "ri-calendar-fill",
      visible: can("leave"),
      active: location.pathname.startsWith("/leave"),
    },
    {
      id: "payroll",
      path: "/payroll-module",
      label: "Payroll",
      shortLabel: "Payroll",
      icon: "ri-money-dollar-circle-line",
      activeIcon: "ri-money-dollar-circle-line",
      visible: can("payroll"),
      active: location.pathname.startsWith("/payroll-module"),
    },
  ].filter((item) => item.visible);

  const columns = Math.max(items.length, 1);

  // Single source of truth for the active index: derived from the route-based
  // `active` flags above. Drives both the highlight pill and the bold styling.
  const activeIndex = items.findIndex((item) => item.active);
  const resolvedActiveIndex = activeIndex >= 0 ? activeIndex : 0;
  const showPill = activeIndex >= 0;

  const { preview, position, handlers } = useMobileNavGesture(columns, (index) => {
    const item = items[index];
    if (item) navigate(item.path);
  });

  const pill = preview ? position : resolvedActiveIndex;

  return (
    <div className="mobile-bottom-nav mobile-glass-dock">
      <nav
        className="mobile-glass-nav"
        aria-label={tx("Mobile Navigation")}
        data-interacting={preview !== null}
        {...handlers}
        style={{ "--glass-count": columns, "--glass-active": pill } as CSSProperties}
      >
        <span aria-hidden="true" className="mobile-glass-selection" data-visible={showPill} />
        {items.map((item, index) => (
          <Link
            key={item.id}
            to={item.path}
            aria-label={tx(item.label)}
            title={tx(item.label)}
            aria-current={item.active ? "page" : undefined}
            data-preview={preview?.index === index}
            className="mobile-glass-item"
          >
            <AppIcon
              key={item.active ? item.activeIcon : item.icon}
              aria-hidden="true"
              className={`${item.active ? item.activeIcon : item.icon} mobile-glass-icon`}
            />
            <span className="mobile-glass-label">{tx(item.shortLabel)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}