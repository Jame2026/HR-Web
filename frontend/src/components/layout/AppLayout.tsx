import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Outlet, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import BottomNav from "./BottomNav";
import { SidebarProvider, useSidebar } from "./SidebarContext";
import { useFCM } from "@/hooks/useFCM";
import { useAuth, usePermissions, isBootstrapAdminEmail } from "@/features/auth";
import GeofenceCheckInAlert from "@/components/GeofenceCheckInAlert";
import { UrgentAnnouncementAlert } from "@/features/notifications-announcements";
import ScrollToTopButton from "@/components/ScrollToTopButton";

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
  const [isMobile, setIsMobile] = useState(window.innerWidth < 480);
  const { collapsed } = useSidebar();
  const { user } = useAuth();
  const { role, loading: permsLoading } = usePermissions();


  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 480);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useFCM();

  if (!permsLoading && !role && !isBootstrapAdminEmail(user?.email)) {
    return <NotInDirectoryScreen />;
  }

  const sidebarWidth = collapsed ? 64 : 260;

  return (
    <div className="flex min-h-screen bg-background w-full max-w-full overflow-x-hidden">
      <Sidebar />
      <div
        className="flex-1 flex flex-col min-h-screen min-w-0 w-full max-w-full overflow-x-hidden transition-all duration-300 ease-in-out"
        style={{ marginLeft: isMobile ? 0 : sidebarWidth }}
      >
        <TopBar />
        <main
          className="app-main-body flex-1 min-w-0 w-full max-w-full overflow-x-hidden pb-20 xs:pb-0"
          style={{ paddingBottom: isMobile ? "calc(4.5rem + env(safe-area-inset-bottom, 0px))" : undefined }}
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
      <ScrollToTopButton />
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
