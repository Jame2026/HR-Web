import { useSearchParams } from 'react-router-dom';
import { usePermissions } from '@/features/auth';
import { RequireModule } from '@/app/router/guards/RequirePermission';
import { AssetRouteLoadingSkeleton } from './components/AssetRouteLoadingSkeleton';
import AssetsPage from './AssetsPage';
import AssetApprovalsPage from './AssetApprovalsPage';
export default function AssetInventoryRoute() {
    const { loading, isEmployee } = usePermissions();
    const [params] = useSearchParams();
    if (loading) return <AssetRouteLoadingSkeleton />;
    // Approval links always show the requests assigned to this account, across business units.
    if (!isEmployee && params.get('view') === 'approvals') return <AssetApprovalsPage />;
    return (
        <RequireModule module="assets" loadingFallback={<AssetRouteLoadingSkeleton />}>
            <AssetsPage />
        </RequireModule>
    );
}
