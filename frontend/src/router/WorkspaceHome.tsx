import { Navigate } from "react-router-dom";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { usePermissions } from "@/features/auth";
import { SIDEBAR_BREAKPOINT } from "@/components/layout/sidebar/useSidebar";

export function WorkspaceHome() {
  const { can, loading } = usePermissions();
  const desktop = window.innerWidth >= SIDEBAR_BREAKPOINT;
  if (desktop && loading) return <PageLoadingSkeleton />;
  return <Navigate to={desktop && can("dashboard") ? "/dashboard" : "/self-service"} replace />;
}
