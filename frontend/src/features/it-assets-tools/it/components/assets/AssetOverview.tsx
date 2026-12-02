import { AssetRequestStatus } from '../../assetRequestEnums';
import { memo } from 'react';
import { useUiText } from '@/hooks/useUiText';
import type { ITAsset } from '../../types';
import type { AssetWorkflowRequest } from '../assignments/workflowTypes';

const ICON_COLORS: Record<string, string> = {
    'Total Assets': '!text-violet-600 dark:!text-violet-400',
    Assigned: '!text-blue-600 dark:!text-blue-400',
    Available: '!text-emerald-600 dark:!text-emerald-400',
    'Under Repair': '!text-amber-600 dark:!text-amber-400',
    'Repair Requests': '!text-orange-600 dark:!text-orange-400',
    'Purchase Requests': '!text-cyan-600 dark:!text-cyan-400',
};

export const AssetOverview = memo(function AssetOverview({
    assets,
    requests,
    requestsLoading = false,
    requestsError = '',
}: {
    assets: ITAsset[];
    requests?: AssetWorkflowRequest[];
    requestsLoading?: boolean;
    requestsError?: string;
}) {
    const $ui = useUiText();
    const openStatuses: readonly AssetRequestStatus[] = [
        AssetRequestStatus.PendingEither,
        AssetRequestStatus.PendingBU,
        AssetRequestStatus.PendingFinance,
        AssetRequestStatus.Approved,
        AssetRequestStatus.Purchased,
        AssetRequestStatus.InRepair,
    ];
    const openRequests = requests?.filter((request) => openStatuses.includes(request.status)) || [];
    const requestCount = (kind: 'repair' | 'purchase') =>
        requestsLoading || requestsError ? null : openRequests.filter((request) => request.kind === kind).length;
    const metrics = [
        { label: 'Total Assets', value: assets.length, icon: 'ri-stack-line' },
        { label: 'Assigned', value: assets.filter((asset) => asset.employee_id).length, icon: 'ri-user-line' },
        {
            label: 'Available',
            value: assets.filter((asset) => !asset.employee_id && asset.status === 'inventory').length,
            icon: 'ri-archive-line',
        },
        {
            label: 'Under Repair',
            value: assets.filter((asset) => asset.status === 'maintenance').length,
            icon: 'ri-tools-line',
        },
        ...(requests
            ? [
                  { label: 'Repair Requests', value: requestCount('repair'), icon: 'ri-file-settings-line' },
                  { label: 'Purchase Requests', value: requestCount('purchase'), icon: 'ri-shopping-cart-line' },
              ]
            : []),
    ];
    return (
        <dl className={`asset-overview${requests ? ' asset-overview-with-requests' : ''}`}>
            {metrics.map(({ label, value, icon }) => (
                <div key={label} className="asset-overview-item">
                    <dt>
                        <span>{$ui(label)}</span>
                        <i className={`${icon} ${ICON_COLORS[label]}`} aria-hidden="true" />
                    </dt>
                    <dd aria-label={value === null ? $ui(requestsLoading ? 'Loading...' : 'Unavailable') : undefined}>
                        {value === null ? '—' : value.toLocaleString()}
                        {(label === 'Repair Requests' || label === 'Purchase Requests') && (
                            <span className="asset-overview-caption">{$ui('Open requests')}</span>
                        )}
                    </dd>
                </div>
            ))}
        </dl>
    );
});
