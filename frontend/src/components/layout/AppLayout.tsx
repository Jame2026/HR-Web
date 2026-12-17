import { useEffect, type CSSProperties } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import BottomNav from "./BottomNav";
import { SIDEBAR_WIDTH, SidebarProvider, useSidebar } from "./SidebarContext";
import { useFCM } from "@/hooks/useFCM";
import { useAuth, usePermissions, isBootstrapAdminEmail } from "@/features/auth";
import GeofenceCheckInAlert from "@/components/GeofenceCheckInAlert";
import { UrgentAnnouncementAlert } from "@/features/notifications-announcements";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { bindSessionSnapshotsTo } from "@/shared/lib/sessionSnapshot";

function NotInDirectoryScreen() {
  const $ui = useAppUiText();
  const { logout } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="bg-card text-card-foreground rounded-sm p-8 max-w-md w-full text-center shadow-xl border border-border">
        <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/40 rounded-sm flex items-center justify-center mx-auto mb-4">
          <AppIcon className="ri-user-unfollow-line text-3xl text-amber-600" />
        </div>
        <h2 className="text-xl font-semibold text-card-foreground mb-2">{$ui("Access Not Activated")}</h2>
        <p className="text-xs text-muted-foreground leading-relaxed mb-6">{$ui("Your account must first be added to the")}<strong>{$ui("Employee Directory")}</strong>{$ui("of your branch before you can access the system. Please contact your Branch Admin or HR to activate your profile.")}</p>
        <button
          type="button"
          onClick={() => logout()}
          className="w-full py-3 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold rounded-sm transition-colors shadow-sm cursor-pointer"
        >{$ui("Sign Out")}</button>
      </div>
    </div>
  );
}

function LayoutContent() {
  const location = useLocation();
  const { collapsed } = useSidebar();
  const { user } = useAuth();
  bindSessionSnapshotsTo(user?.id ?? "");
  const { role, loading: permsLoading } = usePermissions();


  useFCM();

  useEffect(() => {
    if (permsLoading || location.pathname.startsWith("/leave")) return;
    const prefetch = () => {
      void import("@/features/leave-holidays").catch(() => undefined);
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(timer);
  }, [permsLoading, location.pathname]);

  const sidebarWidth = collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded;

  // Enable panel left transitions only after the first paint so a panel never
  // animates its initial position across the screen.
  useEffect(() => {
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => {
        document.documentElement.classList.add("sidebar-ready");
      });
    });
    return () => {
      window.cancelAnimationFrame(outer);
      window.cancelAnimationFrame(inner);
      document.documentElement.classList.remove("sidebar-ready");
    };
  }, []);

  if (!permsLoading && !role && !isBootstrapAdminEmail(user?.email)) {
    return <NotInDirectoryScreen />;
  }

  // The floating progress button overlaps the employee directory rows, so it is not shown there.
  const showScrollToTop = location.pathname !== "/employees";

  return (
    <div className="app-viewport-shell flex min-h-screen bg-background w-full max-w-full overflow-x-hidden">
      <Sidebar />
      <div
        className="app-content flex-1 flex flex-col min-h-screen min-w-0 w-full max-w-full overflow-x-hidden transition-[margin] duration-300 ease-in-out motion-reduce:transition-none"
        style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}
      >
        <TopBar />
        <main
          id="main-content"
          className="app-main-body flex-1 min-w-0 w-full max-w-full overflow-x-hidden"
        >
          <div
            key={location.pathname}
            className="w-full max-w-full overflow-x-hidden"
          >
            <Outlet />
          </div>
        </main>
        <BottomNav />
      </div>
      <GeofenceCheckInAlert />
      <UrgentAnnouncementAlert />
      {showScrollToTop && <ScrollToTopButton />}
    </div>
  );
}

export default function AppLayout() {
  return (
    <SidebarProvider>
      <LayoutContent />
    </SidebarProvider>
  );
}
