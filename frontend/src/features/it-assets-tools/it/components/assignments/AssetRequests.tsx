import { useEffect, useRef, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';

interface RequestRow {
  id: string; revision: string; employee_name: string; category_name: string; quantity: number;
  reason: string; status: string; decision_remark?: string;
}
interface Option { id: string; name: string; manageQuantity: boolean }

export function AssetRequests({ branchId, management = false, onChanged }: { branchId?: string | null; management?: boolean; onChanged?: () => Promise<void> }) {
  const $ui = useUiText();
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const url = management ? `/it/assets/requests?scope=management&branchId=${encodeURIComponent(branchId || '')}` : '/it/assets/requests';
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setRows([]); setOptions([]); setError('');
    if (management && !branchId) { setLoading(false); return; }
    Promise.all([api.get<RequestRow[]>(url), management ? Promise.resolve([]) : api.get<Option[]>('/it/assets/request-options')])
      .then(([requests, choices]) => { if (!cancelled) { setRows(requests); setOptions(choices); } })
      .catch(failure => { if (!cancelled) setError(failure instanceof Error ? failure.message : 'Unable to load asset requests'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [url, management, branchId, revision]);
  const option = options.find(item => item.id === categoryId);
  const run = async (action: () => Promise<unknown>) => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { await action(); if (mounted.current) { setReason(''); setRemark(''); setRevision(value => value + 1); await onChanged?.(); } }
    catch (failure) { if (mounted.current) setError(failure instanceof Error ? failure.message : 'Unable to save asset request'); }
    finally { pending.current = false; if (mounted.current) setBusy(false); }
  };
  const decision = (row: RequestRow, status: string) => run(() => api.post(`/it/assets/requests/${encodeURIComponent(row.id)}/decision`, {
    expected_revision: row.revision, status, remark: status === 'cancelled' ? 'Cancelled by employee' : remark.trim(),
  }));
  const inputClass = 'w-full rounded border border-input bg-white px-3 py-2 text-sm';
  return <section className="space-y-4 rounded-lg border border-border bg-white p-4">
    <div className="flex items-center justify-between"><h2 className="text-base font-medium">{$ui('Asset Requests')}</h2><button type="button" disabled={busy || loading} onClick={() => setRevision(value => value + 1)} className="text-sm text-primary">{$ui('Refresh')}</button></div>
    {!management && options.length > 0 && <form onSubmit={event => { event.preventDefault(); if (option && reason.trim()) void run(() => api.post('/it/assets/requests', { category_id: categoryId, quantity: option.manageQuantity ? quantity : 1, reason: reason.trim() })); }} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm"><span>{$ui('Category')}</span><select aria-label={$ui('Category')} required disabled={busy} value={categoryId} onChange={event => { setCategoryId(event.target.value); setQuantity(1); }} className={inputClass}><option value="">{$ui('Select category')}</option>{options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {option?.manageQuantity && <label className="space-y-1 text-sm"><span>{$ui('Quantity')}</span><input aria-label={$ui('Quantity')} type="number" required min={1} max={100} step={1} disabled={busy} value={quantity} onChange={event => setQuantity(Number(event.target.value))} className={inputClass} /></label>}
      <label className="space-y-1 text-sm sm:col-span-2"><span>{$ui('Reason')}</span><textarea aria-label={$ui('Reason')} required maxLength={2000} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} className={inputClass} /></label>
      <button type="submit" disabled={busy || !option} className="w-fit rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">{$ui('Request Asset')}</button>
    </form>}
    {!management && !loading && !options.length && <p className="text-sm text-muted-foreground">{$ui('No categories currently allow asset requests.')}</p>}
    {management && <label className="block space-y-1 text-sm"><span>{$ui('Decision remark')}</span><textarea aria-label={$ui('Decision remark')} maxLength={2000} disabled={busy} value={remark} onChange={event => setRemark(event.target.value)} className={inputClass} /><span className="text-xs text-muted-foreground">{$ui('Approve and assign uses available units in the employee’s business unit. Each unit receives its own handover record.')}</span></label>}
    {error && <p role="alert" className="text-sm text-destructive">{$ui(error)}</p>}
    {loading ? <p role="status" className="text-sm">{$ui('Loading...')}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Employee', 'Category', 'Quantity', 'Reason', 'Status', 'Decision Remark', 'Actions'].map(title => <th key={title} className="p-2">{$ui(title)}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-t border-border"><td className="p-2">{row.employee_name}</td><td className="p-2">{row.category_name}</td><td className="p-2">{row.quantity}</td><td className="p-2">{row.reason}</td><td className="p-2">{$ui(row.status)}</td><td className="p-2">{row.decision_remark || '—'}</td><td className="p-2">{row.status === 'pending' && (management ? <div className="flex gap-3"><button type="button" disabled={busy || !remark.trim()} onClick={() => void decision(row, 'fulfilled')} className="text-primary disabled:opacity-50">{$ui('Approve and assign')}</button><button type="button" disabled={busy || !remark.trim()} onClick={() => void decision(row, 'rejected')} className="text-destructive disabled:opacity-50">{$ui('Reject')}</button></div> : <button type="button" disabled={busy} onClick={() => void decision(row, 'cancelled')} className="text-destructive">{$ui('Cancel')}</button>)}</td></tr>)}{!rows.length && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground">{$ui('No asset requests')}</td></tr>}</tbody></table></div>}
  </section>;
}
