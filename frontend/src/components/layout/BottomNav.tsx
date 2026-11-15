import type { CSSProperties } from "react";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation } from "react-router-dom";
import { usePermissions } from "@/features/auth";

export default function BottomNav() {
  const tx = useUiText();
  const location = useLocation();
  const { can } = usePermissions();
  const currentTab = new URLSearchParams(location.search).get("tab");

  const items = [
    {
      id: "home",
      path: can("dashboard") ? "/dashboard" : "/self-service",
      label: "Home",
      shortLabel: "Home",
      icon: "ri-home-5-line",
      activeIcon: "ri-home-5-fill",
      visible: true,
      active: location.pathname.startsWith("/dashboard") || (location.pathname === "/self-service" && !currentTab),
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
      id: "payroll",
      path: can("payroll") ? "/payroll-module" : "/self-service?tab=payslips",
      label: "My Payroll",
      shortLabel: "Payroll",
      icon: "ri-wallet-3-line",
      activeIcon: "ri-wallet-3-fill",
      visible: true,
      active: location.pathname.startsWith("/payroll") || (location.pathname === "/self-service" && currentTab === "payslips"),
    },
  ].filter((item) => item.visible);
  const activeIndex = items.findIndex((item) => item.active);

  return (
    <div className="mobile-bottom-nav mobile-glass-dock">
      <nav
        className="mobile-glass-nav"
        aria-label={tx("Mobile Navigation")}
        style={{ "--glass-count": items.length + 1, "--glass-active": Math.max(0, activeIndex) } as CSSProperties}
      >
        <span aria-hidden="true" className="mobile-glass-selection" data-visible={activeIndex >= 0} />
        {items.map((item) => (
          <Link
            key={item.id}
            to={item.path}
            aria-label={tx(item.label)}
            title={tx(item.label)}
            aria-current={item.active ? "page" : undefined}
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
          onClick={() => window.dispatchEvent(new CustomEvent("toggle-mobile-drawer"))}
          aria-label={tx("More Apps & Modules")}
          title={tx("More Apps & Modules")}
          className="mobile-glass-item"
        >
          <AppIcon aria-hidden="true" className="ri-apps-2-line mobile-glass-icon" />
          <span className="mobile-glass-label">{tx("More")}</span>
        </button>
      </nav>
    </div>
  );
}
