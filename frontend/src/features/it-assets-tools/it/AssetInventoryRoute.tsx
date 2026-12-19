import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePermissions } from '@/features/auth';
import { RequireModule } from '@/app/router/guards/RequirePermission';
import { api } from '@/shared/lib/apiClient';
import { AssetRouteLoadingSkeleton } from './components/AssetRouteLoadingSkeleton';
import AssetsPage from './AssetsPage';
import AssetApprovalsPage from './AssetApprovalsPage';
export default function AssetInventoryRoute() {
    const { loading, isEmployee } = usePermissions();
    const [params] = useSearchParams();
    const approvalsView = params.get('view') === 'approvals';
    const checkViewer = !loading && isEmployee && approvalsView;
    const [assetViewer, setAssetViewer] = useState<boolean>();
    useEffect(() => {
        if (!checkViewer) return;
        let active = true;
        api.get<string[]>('/approval-flows/request-access/me', { cache: 'no-store', signal: AbortSignal.timeout(15000) })
            .then(modules => { if (active) setAssetViewer(modules.some(module => module.startsWith('asset_'))); })
            .catch(() => { if (active) setAssetViewer(false); });
        return () => { active = false; };
    }, [checkViewer]);
    if (loading || (checkViewer && assetViewer === undefined)) return <AssetRouteLoadingSkeleton />;
    // Approval links always show the requests assigned to this account, across business units.
    if (approvalsView && (!isEmployee || assetViewer)) return <AssetApprovalsPage assetViewer={!!assetViewer} />;
    return (
        <RequireModule module="assets" loadingFallback={<AssetRouteLoadingSkeleton />}>
            <AssetsPage />
        </RequireModule>
    );
}
