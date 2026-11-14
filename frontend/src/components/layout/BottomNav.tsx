import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation } from "react-router-dom";
import { usePermissions } from "@/features/auth";
import { RoomGeometricIcon } from "@/components/icons/RoomGeometricIcon";

export default function BottomNav() {
  const $ui = useAppUiText();
  const tx = useUiText();
  const location = useLocation();
  const { can } = usePermissions();
  const searchParams = new URLSearchParams(location.search);
  const currentTab = searchParams.get("tab");

  const NAV_ITEMS = [
    {
      id: "home",
      path: can("dashboard") ? "/dashboard" : "/self-service",
      label: "Home",
      icon: "ri-home-5-line",
      activeIcon: "ri-home-5-fill",
      visible: true,
      isActive: location.pathname.startsWith("/dashboard") || (location.pathname === "/self-service" && !currentTab),
    },
    {
      id: "leave",
      path: can("leave") ? "/leave" : "/self-service?tab=leave",
      label: "My Leave",
      icon: "ri-calendar-line",
      activeIcon: "ri-calendar-fill",
      visible: true,
      isActive: location.pathname.startsWith("/leave") || (location.pathname === "/self-service" && currentTab === "leave"),
    },
    {
      id: "attendance",
      path: "/self-service?tab=attendance",
      label: "My Attendance",
      icon: "ri-fingerprint-line",
      activeIcon: "ri-fingerprint-fill",
      visible: true,
      isActive: location.pathname === "/self-service" && currentTab === "attendance",
    },
    {
      id: "payroll",
      path: can("payroll") ? "/payroll-module" : "/self-service?tab=payslips",
      label: "My Payroll",
      icon: "ri-wallet-3-line",
      activeIcon: "ri-wallet-3-fill",
      visible: true,
      isActive: location.pathname.startsWith("/payroll") || (location.pathname === "/self-service" && currentTab === "payslips"),
    },
    {
      id: "meeting-rooms",
      path: "/meeting-rooms",
      label: "Rooms",
      icon: "ri-community-line",
      activeIcon: "ri-community-fill",
      visible: can("meeting-rooms"),
      isActive: location.pathname.startsWith("/meeting-rooms"),
    },
  ].filter((item) => item.visible);

  const handleOpenMore = (e: React.MouseEvent) => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent("toggle-mobile-drawer"));
  };

  return (
    <div className="mobile-bottom-nav fixed bottom-4 sm:bottom-6 left-0 right-0 z-50 flex justify-center pointer-events-none px-3" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <nav
        className="pointer-events-auto flex items-center gap-2 sm:gap-3.5 bg-card/95 backdrop-blur-2xl border border-border shadow-lg rounded-full px-3.5 py-2 sm:px-4 sm:py-2.5 transition-all"
        role="navigation"
        aria-label={tx("Mobile Navigation")}
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.id}
            to={item.path}
            aria-label={tx(item.label)}
            title={tx(item.label)}
            className={`flex items-center justify-center transition-all duration-300 active:scale-80 ${
              item.isActive
                ? "bg-accent text-accent-foreground rounded-full px-5 sm:px-6 py-2.5 sm:py-3 ring-1 ring-primary/10"
                : "text-muted-foreground hover:text-foreground p-2.5 sm:p-3 rounded-full hover:bg-muted"
            }`}
          >
            {item.id === "meeting-rooms" ? (
              <RoomGeometricIcon className="w-[22px] h-[22px] sm:w-[24px] sm:h-[24px]" />
            ) : (
              <AppIcon className={`${item.isActive ? item.activeIcon : item.icon} text-[22px] sm:text-[24px] leading-none transition-transform duration-200`} />
            )}
          </Link>
        ))}

        {/* More / All Modules Drawer Button */}
        <button
          type="button"
          onClick={handleOpenMore}
          aria-label={tx("More Apps & Modules")}
          title={tx("More Apps & Modules")}
          className="flex items-center justify-center text-muted-foreground hover:text-foreground p-2.5 sm:p-3 rounded-full hover:bg-muted active:scale-95 transition-all duration-200 cursor-pointer"
        >
          <AppIcon className="ri-apps-2-line text-[22px] sm:text-[24px] leading-none" />
        </button>
      </nav>
    </div>
  );
}
