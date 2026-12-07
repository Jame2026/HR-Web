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

  const items = [
    {
      id: "home",
      // This dock only renders on phones, so Home opens the mobile self-service
      // presence screen (the dashboard stays a desktop surface). Falls back to the
      // dashboard when the self-service module is not granted.
      path: can("self-service") ? "/self-service" : "/dashboard",
      label: "Home",
      shortLabel: "Home",
      icon: "ri-home-5-line",
      activeIcon: "ri-home-5-fill",
      visible: true,
      active: location.pathname.startsWith("/dashboard") || (location.pathname === "/self-service" && !currentTab),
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
      id: "leave",
      path: "/leave",
      label: "My Leave",
      shortLabel: "Leave",
      icon: "ri-calendar-line",
      activeIcon: "ri-calendar-fill",
      visible: can("leave"),
      active: location.pathname.startsWith("/leave"),
    },
  ].filter((item) => item.visible);
  const columns = items.length + 1;
  const openMore = () => window.dispatchEvent(new CustomEvent("toggle-mobile-drawer"));
  const { preview, position, handlers } = useMobileNavGesture(columns, (index) => {
    const item = items[index];
    if (item) navigate(item.path);
    else openMore();
  });

  // The pill rests on the current page, then tracks the finger during a drag
  // preview so the highlight lands on whichever tab would be selected. Pages
  // opened from More are not dock tabs, so no pill is shown there.
  const activeIndex = items.findIndex((item) => item.active);
  const pill = preview ? position : Math.max(activeIndex, 0);
  const showPill = preview !== null || activeIndex >= 0;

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
            <AppIcon aria-hidden="true" className={`${item.active ? item.activeIcon : item.icon} mobile-glass-icon`} />
            <span className="mobile-glass-label">{tx(item.shortLabel)}</span>
          </Link>
        ))}
        <button
          type="button"
          id="mobile-menu-trigger"
          aria-haspopup="dialog"
          onClick={openMore}
          aria-label={tx("More Apps & Modules")}
          title={tx("More Apps & Modules")}
          data-preview={preview?.index === items.length}
          className="mobile-glass-item"
        >
          <AppIcon aria-hidden="true" className="ri-apps-2-line mobile-glass-icon" />
          <span className="mobile-glass-label">{tx("More")}</span>
        </button>
      </nav>
    </div>
  );
}
