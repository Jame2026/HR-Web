import { usePermissions } from "@/features/auth";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import EmployeeAssetsPage from "./EmployeeAssetsPage";
import ITManagement from "./page";

export default function AssetsPage() {
    const { isEmployee, loading } = usePermissions();
    if (loading) return <PageLoadingSkeleton />;
    return isEmployee ? <EmployeeAssetsPage /> : <ITManagement />;
}
