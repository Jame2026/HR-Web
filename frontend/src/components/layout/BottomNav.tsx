import type { CSSProperties } from "react";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMobileNavGesture } from "./useMobileNavGesture";
import { useTodayPunchState } from "./useTodayCheckIn";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";

export default function BottomNav() {
  const tx = useUiText();
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const { employee } = useMyEmployee();
  const currentTab = new URLSearchParams(location.search).get("tab");
  const punchState = useTodayPunchState(employee?.id, `${location.pathname}${location.search}`);

  // The dock's middle slot is the employee's punch action rather than Home, so a
  // glance at the tab bar says whether they still owe a punch and which one.
  // Without self-service access the tap lands on the dashboard, where no punch
  // action exists, so the slot stays Home instead of promising one.
  const canPunch = can("self-service");
  const punchTab = !canPunch
    ? { label: "Home", icon: "ri-home-5-line", activeIcon: "ri-home-5-fill" }
    : punchState === "not-checked-in"
      ? { label: "Check In", icon: "ri-login-box-line", activeIcon: "ri-login-box-line" }
      : punchState === "checked-in"
        ? { label: "Check Out", icon: "ri-logout-box-r-line", activeIcon: "ri-logout-box-r-line" }
        : punchState === "checked-out"
          ? { label: "Completed", icon: "ri-checkbox-circle-line", activeIcon: "ri-checkbox-circle-fill" }
          : { label: "Home", icon: "ri-home-5-line", activeIcon: "ri-home-5-fill" };

  const items = [
    {
      // Attendance takes the first slot; Home (the mobile self-service presence
      // screen) sits where Attendance used to be.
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
      // This dock only renders on phones, so this tab opens the mobile self-service
      // presence screen (the dashboard stays a desktop surface). Falls back to the
      // dashboard when the self-service module is not granted. Until the employee
      // finishes the day it advertises the pending punch instead of Home.
      path: canPunch ? "/self-service" : "/dashboard",
      label: punchTab.label,
      shortLabel: punchTab.label,
      icon: punchTab.icon,
      activeIcon: punchTab.activeIcon,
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
  const { preview, position, handlers } = useMobileNavGesture(columns, (index) => {
    const item = items[index];
    if (item) navigate(item.path);
  });

  // The pill rests on the current page, then tracks the finger during a drag
  // preview so the highlight lands on whichever tab would be selected. Pages
  // outside the dock are reached from the side drawer, so no pill is shown there.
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
      </nav>
    </div>
  );
}
