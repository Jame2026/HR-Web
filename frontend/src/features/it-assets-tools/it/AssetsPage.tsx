import { usePermissions } from "@/features/auth";
import EmployeeAssetsPage from "./EmployeeAssetsPage";
import ITManagement from "./page";

export default function AssetsPage() {
    // AssetInventoryRoute owns the permission-loading boundary.
    const { isEmployee } = usePermissions();
    return isEmployee ? <EmployeeAssetsPage /> : <ITManagement />;
}
