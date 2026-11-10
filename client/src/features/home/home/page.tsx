import { usePermissions } from "@/features/auth";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { getDashboardTier } from "@/lib/dashboardTier";
import CompanyDashboard from "./CompanyDashboard";
import { SelfServiceHome } from "@/features/self-service";

export default function Dashboard() {
  const { role, loading } = usePermissions();

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  const tier = getDashboardTier(role);
  return tier === "self_service" ? <SelfServiceHome /> : <CompanyDashboard />;
}
