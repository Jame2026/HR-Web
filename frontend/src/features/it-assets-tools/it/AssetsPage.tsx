import { usePermissions } from "@/features/auth";
import { AssetsLoadingSkeleton } from "./components/AssetsLoadingSkeleton";
import EmployeeAssetsPage from "./EmployeeAssetsPage";
import ITManagement from "./page";

export default function AssetsPage() {
    const { isEmployee, loading } = usePermissions();
    if (loading) return <AssetsLoadingSkeleton />;
    return isEmployee ? <EmployeeAssetsPage /> : <ITManagement />;
}
