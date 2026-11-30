import { AssetExportMenu } from "../assets/AssetExportMenu";
import { exportAssetRows } from "../../exportUtils";
import { AssetBulkActionMenu } from "../assets/AssetBulkActionMenu";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { useAssetRowSelection } from "../../hooks/useAssetRowSelection";
import { useAssetDetail } from "../../hooks/useAssetDetail";
import { AssetRequestStatus, AssetRequestAction } from '../../assetRequestEnums';
import { AssetRequestDetails } from './AssetRequestDetails';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';
import type { Branch, ITAsset, ITAssetAccessScope } from '../../types';
import { AssetWorkflowForm } from './AssetWorkflowForm';
import { AssetRequestDecision } from './AssetRequestDecision';
import { actionLabel, statusLabel, type AssetWorkflowRequest } from './workflowTypes';
export function AssetRequests({
    branchId,
    kind,
    management = false,
    onChanged,
    assets = [],
    branches = [],
    accessScope,
    onRequestRepair,
    showCreateActions = true,
}: {
    branchId?: string | null;
    kind?: "purchase" | "repair";
    management?: boolean;
    onChanged?: () => Promise<void>;
    assets?: ITAsset[];
    branches?: Branch[];
    accessScope?: ITAssetAccessScope;
    showCreateActions?: boolean;
    onRequestRepair?: () => void;
}) {
    const $ui = useUiText();
    const [rows, setRows] = useState<AssetWorkflowRequest[]>([]),
        [loading, setLoading] = useState(true),
        [error, setError] = useState('');
    const [revision, setRevision] = useState(0),
        [filter, setFilter] = useState('all');
    // The purchase form lives in the URL (form=purchase) so refresh, Back and shared links keep it open.
    const [params, setParams] = useSearchParams();
    const purchaseOpen = params.get('form') === 'purchase';
    const setPurchaseOpen = (open: boolean) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (open) {
                    next.set('form', 'purchase');
                    next.delete('detail');
                } else next.delete('form');
                return next;
            },
            { replace: !open },
        );
    const [decision, setDecision] = useState<{ row: AssetWorkflowRequest; action: AssetRequestAction } | null>(null);
    const { id: detailId, open: openDetail, close: closeDetail } = useAssetDetail("request");
    const url = management
        ? `/it/assets/requests?scope=management&branchId=${encodeURIComponent(branchId || '')}`
        : '/it/assets/requests?scope=approvals';
    useEffect(() => {
        let cancelled = false;
        setRows([]);
        setError('');
        setLoading(true);
        if (management && !branchId) {
            setLoading(false);
            return;
        }
        api.get<AssetWorkflowRequest[]>(url)
            .then((result) => {
                if (!cancelled) setRows(result);
            })
            .catch((failure) => {
                if (!cancelled) setError(failure.message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [url, management, branchId, revision]);
    const refresh = async () => {
        setRevision((value) => value + 1);
        await onChanged?.();
    };
    const requestRows = kind ? rows.filter((row) => row.kind === kind) : rows;
    const detail = requestRows.find((row) => row.id === detailId);
    const visible = requestRows.filter((row) => filter === 'all' || row.status === filter);
    const selection = useAssetRowSelection(visible);
    const pageTitle = kind === 'purchase' ? 'Purchase Requests' : 'Repair Requests';
    const createLabel = kind === 'purchase' ? 'Request Purchase' : 'Request Repair';
    return (
        <div className="space-y-4">
            <div key={detail?.id ?? 'request-list'} className="asset-page-enter space-y-4">
                {detail ? (
                    <AssetRequestDetails
                        row={detail}
                        onClose={closeDetail}
                        onAction={(action) => setDecision({ row: detail, action })}
                    />
                ) : <>
                    {kind && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h1 className="asset-directory-heading">{$ui(pageTitle)}</h1>
                            {management && branchId && showCreateActions && (kind !== 'repair' || onRequestRepair) && (
                                <button type="button" onClick={kind === 'repair' ? onRequestRepair : () => setPurchaseOpen(true)}
                                    className="asset-directory-create bg-primary text-primary-foreground">
                                    <i className="ri-add-line" aria-hidden="true" />
                                    {$ui(createLabel)}
                                </button>
                            )}
                        </div>
                    )}
                    <section className="asset-requests-panel rounded-lg border border-border bg-white">
                        <div className="asset-requests-header">
                            <div className="flex items-center gap-2.5">
                                <h2 className="text-lg font-medium">
                                    {$ui(kind ? 'Request Records' : management ? 'Asset Requests' : 'Asset Approvals')}
                                </h2>
                                <span className="asset-requests-count">{loading ? '—' : requestRows.length}</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {!kind && management && branchId && showCreateActions && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setPurchaseOpen(true)}
                                            className="rounded bg-primary px-3 py-2 text-sm text-white"
                                        >
                                            {$ui('Request Purchase')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={onRequestRepair}
                                            className="rounded border border-input px-3 py-2 text-sm"
                                        >
                                            {$ui('Request Repair')}
                                        </button>
                                    </>
                                )}
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setRevision((value) => value + 1)}
                                    className="asset-requests-refresh"
                                >
                                    <i className={`ri-refresh-line ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                                    {$ui('Refresh')}
                                </button>
                            </div>
                        </div>
                        <div className="asset-requests-toolbar">
                            <div className="asset-requests-filter">
                                <AssetSelect
                                    aria-label={$ui('Request status filter')}
                                    value={filter}
                                    onChange={(event) => setFilter(event.target.value)}
                                    className="rounded border border-input bg-white px-3 py-2"
                                >
                                    <option value="all">{$ui('All statuses')}</option>
                                    {Object.values(AssetRequestStatus).map((status) => (
                                        <option key={status} value={status}>
                                            {$ui(statusLabel(status))}
                                        </option>
                                    ))}
                                </AssetSelect>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {!!visible.length && <AssetBulkActionMenu selectedAssetIds={selection.ids}
                                    onSelectAll={selection.selectAll} onClearSelection={selection.clear} />}
                                <AssetExportMenu disabled={loading || !visible.length} onExport={(format) => exportAssetRows(
                                    selection.exportRows.map((row) => ({
                                        Request: row.asset_name || row.category_name,
                                        Category: row.category_name,
                                        Type: row.kind,
                                        "Requested By": row.created_by_name || row.employee_name,
                                        Quantity: row.quantity,
                                        Budget: row.estimated_cost,
                                        Currency: row.currency,
                                        Status: statusLabel(row.status),
                                    })),
                                    kind ? `asset_${kind}_requests` : 'asset_requests',
                                    format,
                                )} />
                            </div>
                        </div>
                        {error && (
                            <p role="alert" className="mx-5 mb-4 text-sm text-destructive">
                                {error}
                            </p>
                        )}
                        {loading ? (
                            <p role="status">{$ui('Loading...')}</p>
                        ) : (
                            <div className="asset-requests-table overflow-x-auto">
                                <table className="w-full min-w-[760px] text-left text-sm">
                                    <thead>
                                        <tr>
                                            <th scope="col" className="w-10 p-3">
                                            <Checkbox checked={selection.checked} disabled={!visible.length}
                                                onCheckedChange={selection.toggleAll} aria-label={$ui('Select all')} />
                                        </th>
                                        {['Request', 'Requested By', 'Quantity', 'Budget', 'Status', 'Actions'].map(
                                                (label) => (
                                                    <th key={label} className="p-3">
                                                        {$ui(label)}
                                                    </th>
                                                ),
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visible.map((row) => (
                                            <tr
                                                id={`asset-request-${row.id}`}
                                                key={row.id}
                                                className="border-t border-border align-top hover:bg-muted/30"
                                            >
                                                <td className="p-3">
                                                    <Checkbox checked={selection.ids.includes(row.id)}
                                                        onCheckedChange={() => selection.toggle(row.id)}
                                                        aria-label={$ui('Select {{value0}}', { value0: row.asset_name || row.category_name })} />
                                                </td>
                                                <td className="p-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => openDetail(row.id)}
                                                        className="block max-w-sm truncate text-left font-medium text-primary hover:underline"
                                                        title={row.asset_name || row.category_name}
                                                    >
                                                        {$ui(
                                                            row.kind === 'repair'
                                                                ? 'Repair'
                                                                : row.kind === 'purchase'
                                                                  ? 'Purchase'
                                                                  : 'Legacy stock request',
                                                        )}{' '}
                                                        · {row.asset_name || row.category_name}
                                                    </button>
                                                </td>
                                                <td className="max-w-[240px] break-words p-3">
                                                    {row.created_by_name || row.employee_name || '—'}
                                                </td>
                                                <td className="p-3">{row.quantity}</td>
                                                <td className="whitespace-nowrap p-3">
                                                    {row.currency} {row.estimated_cost ?? '—'}
                                                </td>
                                                <td className="p-3">
                                                    <span
                                                        data-request-status={row.status}
                                                        className="asset-request-status inline-block whitespace-nowrap rounded bg-muted px-2 py-1 text-xs"
                                                    >
                                                        {$ui(statusLabel(row.status))}
                                                    </span>
                                                </td>
                                                <td className="p-3">
                                                    <div className="flex flex-wrap gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openDetail(row.id)}
                                                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-input px-3 py-2 text-primary hover:bg-primary/5"
                                                        >
                                                            <i className="ri-eye-line" aria-hidden="true" />
                                                            {$ui('View Details')}
                                                        </button>
                                                        {row.actions?.map((action) => (
                                                            <button
                                                                key={action}
                                                                type="button"
                                                                onClick={() => setDecision({ row, action })}
                                                                className={`rounded border px-3 py-2 ${action === AssetRequestAction.Reject ? 'border-destructive/30 text-destructive' : 'border-input text-primary'}`}
                                                            >
                                                                {$ui(actionLabel(action))}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                        {!visible.length && (
                                            <tr>
                                                <td colSpan={7} className="p-6 text-center text-muted-foreground">
                                                    {$ui('No asset requests')}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>}
            </div>
            {management && branchId && purchaseOpen && (
                <AssetWorkflowForm
                    key={branchId}
                    branchId={branchId}
                    assets={assets}
                    branches={branches}
                    accessScope={accessScope}
                    kind="purchase"
                    onClose={() => setPurchaseOpen(false)}
                    onSaved={refresh}
                />
            )}
            {decision && (
                <AssetRequestDecision
                    row={decision.row}
                    action={decision.action}
                    onClose={() => setDecision(null)}
                    onSaved={refresh}
                />
            )}
        </div>
    );
}
