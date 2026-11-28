import { usePermissions } from '@/features/auth';
import PageLoadingSkeleton from '@/components/PageLoadingSkeleton';
import { useUiText } from '@/hooks/useUiText';
import { AssetRequests } from './components/assignments/AssetRequests';
import './asset-ui.css';
export default function AssetApprovalsPage() {
    const { loading, isEmployee, can } = usePermissions();
    const $ui = useUiText();
    if (loading) return <PageLoadingSkeleton />;
    return (
        <div data-asset-ui="" className="space-y-4 p-4 sm:p-6">
            <div className="flex items-center justify-between">
                <h1 className="text-xl font-medium">{$ui('Asset Approvals')}</h1>
                {can('assets') && (
                    <a href="/assets?tab=assets&action=register" className="text-sm text-primary">
                        {$ui('Register Asset')}
                    </a>
                )}
            </div>
            {isEmployee ? (
                <p>
                    {$ui(
                        'Employees have view-only asset access. Approval access is assigned to BU and Finance accounts.',
                    )}
                </p>
            ) : (
                <AssetRequests />
            )}
        </div>
    );
}
