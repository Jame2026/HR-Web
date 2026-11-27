import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';
import type { Branch, ITAsset } from '../../types';
import { AssetWorkflowForm } from './AssetWorkflowForm';
import { AssetRequestDecision } from './AssetRequestDecision';
import { actionLabel, statusLabel, type AssetWorkflowRequest } from './workflowTypes';
export function AssetRequests({ branchId, management = false, onChanged, assets = [], branches = [], initialAction, onActionClosed, showCreateActions = true }: {
  branchId?: string | null; management?: boolean; onChanged?: () => Promise<void>; assets?: ITAsset[]; branches?: Branch[];
  showCreateActions?: boolean;
  initialAction?: { kind: 'purchase' | 'repair'; assetId?: string } | null; onActionClosed?: () => void;
}) {
  const $ui = useUiText(), [params] = useSearchParams();
  const [rows, setRows] = useState<AssetWorkflowRequest[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [revision, setRevision] = useState(0), [filter, setFilter] = useState('all');
  const [create, setCreate] = useState<{ kind: 'purchase' | 'repair'; assetId?: string } | null>(initialAction || null);
  const [decision, setDecision] = useState<{ row: AssetWorkflowRequest; action: string } | null>(null);
  const [detailId, setDetail] = useState<string | null>(params.get('highlight'));
  useEffect(() => { if (initialAction) setCreate(initialAction); }, [initialAction]);
  useEffect(() => { setDetail(params.get('highlight')); }, [params]);
  const url = management ? `/it/assets/requests?scope=management&branchId=${encodeURIComponent(branchId || '')}` : '/it/assets/requests?scope=approvals';
  useEffect(() => {
    let cancelled = false; setRows([]); setError(''); setLoading(true);
    if (management && !branchId) { setLoading(false); return; }
    api.get<AssetWorkflowRequest[]>(url).then(result => { if (!cancelled) setRows(result); }).catch(failure => { if (!cancelled) setError(failure.message); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [url, management, branchId, revision]);
  const refresh = async () => { setRevision(value => value + 1); await onChanged?.(); };
  const closeCreate = () => { setCreate(null); onActionClosed?.(); };
  const visible = rows.filter(row => filter === 'all' || row.status === filter);
  return <div className="space-y-4">
    <section className="space-y-4 rounded-lg border border-border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-medium">{$ui(management ? 'Asset Requests' : 'Asset Approvals')}</h2><div className="flex flex-wrap gap-3">
        {management && branchId && showCreateActions && <><button type="button" onClick={() => setCreate({ kind: 'purchase' })} className="rounded bg-primary px-3 py-2 text-sm text-white">{$ui('Request Purchase')}</button><button type="button" onClick={() => setCreate({ kind: 'repair' })} className="rounded border border-input px-3 py-2 text-sm">{$ui('Request Repair')}</button></>}
        <button type="button" disabled={loading} onClick={() => setRevision(value => value + 1)} className="text-sm text-primary">{$ui('Refresh')}</button>
      </div></div>
      <p className="text-sm text-muted-foreground">{$ui('HR submits → Approval under the configured AND / OR rule → Purchase / Repair → Receipt / Completion')}</p>
      <label className="flex w-fit items-center gap-2 text-sm">{$ui('Status')}<AssetSelect aria-label={$ui('Request status filter')} value={filter} onChange={event => setFilter(event.target.value)} className="rounded border border-input bg-white px-3 py-2"><option value="all">{$ui('All statuses')}</option>{['pending_either','pending_bu','pending_finance','approved','purchased','received','in_repair','completed','rejected','cancelled'].map(status => <option key={status} value={status}>{$ui(statusLabel(status))}</option>)}</AssetSelect></label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loading ? <p role="status">{$ui('Loading...')}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Request', 'Requested By', 'Quantity', 'Budget', 'Status', 'Actions'].map(label => <th key={label} className="p-3">{$ui(label)}</th>)}</tr></thead><tbody>{visible.map(row => <tr id={`asset-request-${row.id}`} key={row.id} className="border-t border-border"><td className="p-3"><button type="button" onClick={() => setDetail(detailId === row.id ? null : row.id)} className="text-left text-primary">{$ui(row.kind === 'repair' ? 'Repair' : row.kind === 'purchase' ? 'Purchase' : 'Legacy stock request')} · {row.asset_name || row.category_name}</button>{detailId === row.id && <div className="mt-3 min-w-64 space-y-3 rounded border border-border p-3 text-sm text-foreground"><p className="whitespace-pre-wrap">{row.reason}</p>
        <dl className="space-y-2">{[
          ['Specifications', row.specifications], ['Intended User / Department', row.requested_for], ['Vendor / Supplier', row.vendor_supplier],
          ['Asset Tag ID', row.asset_tag || row.asset_details?.asset_tag], ['Serial Number', row.asset_serial_number || row.asset_details?.serial_number], ['Assigned To', row.asset_holder],
          ['Condition', row.asset_condition || row.asset_details?.condition], ['Physical Location / Branch', row.asset_location || row.asset_details?.site],
          ['Asset Description / Accessories', row.asset_description], ['Warranty To', row.asset_warranty_to || row.asset_details?.warranty_to],
          ['Type', row.asset_details?.type], ['Use For', row.asset_details?.use_for],
          ['Lifecycle Period', row.asset_details?.lifecycle_years == null ? null : String(row.asset_details.lifecycle_years)],
          ['Warranty From', row.asset_details?.warranty_from], ['Purchase Date', row.asset_details?.purchase_date],
          [row.kind === 'repair' ? 'Original Asset Cost' : 'Estimated Unit Cost', row.asset_details?.price == null ? null : `${row.asset_details.price_currency || ''} ${row.asset_details.price}`],
          ['Repair Work / Parts Needed', row.repair_work], ['Accessories Sent for Repair', row.repair_accessories],
        ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="font-medium">{$ui(label)}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd></div>)}</dl><p>{$ui('Approval rule')}: {row.approval_mode || 'AND'} · {$ui(row.approval_mode === 'OR' ? 'Either approver may approve' : 'Both approvers must approve')}</p><p>{$ui('BU Approver')}: {row.bu_name || '—'} · {$ui('Finance Approver')}: {row.finance_name || '—'}</p><p>{$ui('Required Date')}: {row.required_date || '—'}</p>{row.actual_cost !== undefined && <p>{$ui('Actual Cost')}: {row.currency} {row.actual_cost}</p>}{row.attachments?.map((item, index) => <a key={index} href={item.url} target="_blank" rel="noopener noreferrer" className="block text-primary underline">{item.name}</a>)}<ol className="space-y-2">{row.history?.map((event, index) => <li key={index} className="border-l-2 border-primary/30 pl-3"><p className="font-medium">{$ui(event.action.replace(/_/g, ' '))} · {event.actor_name}</p><p className="text-xs text-muted-foreground">{new Date(event.at).toLocaleString()}</p><p className="whitespace-pre-wrap">{event.remark}</p></li>)}</ol></div>}</td><td className="p-3">{row.created_by_name || row.employee_name}</td><td className="p-3">{row.quantity}</td><td className="p-3">{row.currency} {row.estimated_cost ?? '—'}</td><td className="p-3"><span className="rounded bg-muted px-2 py-1">{$ui(statusLabel(row.status))}</span></td><td className="p-3"><div className="flex flex-wrap gap-2">{row.actions?.map(action => <button key={action} type="button" onClick={() => setDecision({ row, action })} className={`rounded border px-3 py-2 ${action === 'reject' ? 'border-destructive/30 text-destructive' : 'border-input text-primary'}`}>{$ui(actionLabel(action))}</button>)}</div></td></tr>)}{!visible.length && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">{$ui('No asset requests')}</td></tr>}</tbody></table></div>}
    </section>
    {management && branchId && create && <AssetWorkflowForm key={`${branchId}-${create.kind}-${create.assetId || ''}`} branchId={branchId} assets={assets} branches={branches} kind={create.kind} assetId={create.assetId} onClose={closeCreate} onSaved={refresh} />}
    {decision && <AssetRequestDecision row={decision.row} action={decision.action} onClose={() => setDecision(null)} onSaved={refresh} />}
  </div>;
}
