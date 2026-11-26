import { useEffect, useRef, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';
import { uploadFileToS3 } from '@/lib/s3-storage';
import type { ITAsset } from '../../types';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
interface Option { id: string; name: string; manageQuantity: boolean }
export function AssetWorkflowForm({ kind, branchId, assets, assetId = '', onClose, onSaved }: {
  kind: 'purchase' | 'repair'; branchId: string; assets: ITAsset[]; assetId?: string; onClose: () => void; onSaved: () => Promise<void>;
}) {
  const $ui = useUiText();
  const [options, setOptions] = useState<Option[]>([]), [configured, setConfigured] = useState(false);
  const [category, setCategory] = useState(''), [selectedAsset, setAsset] = useState(assetId);
  const [quantity, setQuantity] = useState(1), [cost, setCost] = useState('');
  const [currency, setCurrency] = useState('USD'), [reason, setReason] = useState(''), [date, setDate] = useState('');
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string }>>([]);
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [uploading, setUploading] = useState(false), [error, setError] = useState('');
  const pending = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let cancelled = false;
    api.get<{ categories: Option[]; configured: boolean }>(`/it/assets/request-options?branchId=${encodeURIComponent(branchId)}`).then(result => { if (!cancelled) { setOptions(result.categories); setConfigured(result.configured); } }).catch(failure => { if (!cancelled) setError(failure.message); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [branchId]);
  const option = options.find(item => item.id === category);
  const upload = async (file?: File) => {
    if (!file || attachments.length >= 10) return;
    setUploading(true); setError('');
    try { const saved = await uploadFileToS3(file, 'assets/requests'); if (mounted.current) setAttachments(previous => [...previous, { name: saved.name, url: saved.url }]); }
    catch (failure) { if (mounted.current) setError(failure instanceof Error ? failure.message : 'Upload failed'); }
    finally { if (mounted.current) setUploading(false); }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (pending.current || uploading || !configured) return;
    pending.current = true; setSaving(true); setError('');
    try {
      await api.post('/it/assets/requests', { kind, branch_id: branchId, ...(kind === 'purchase' ? { category_id: category } : { asset_id: selectedAsset }), quantity: kind === 'repair' || !option?.manageQuantity ? 1 : quantity, reason: reason.trim(), estimated_cost: Number(cost), currency, required_date: date || null, attachments });
      if (mounted.current) { await onSaved(); onClose(); }
    } catch (failure) { if (mounted.current) setError(failure instanceof Error ? failure.message : 'Unable to submit request'); }
    finally { pending.current = false; if (mounted.current) setSaving(false); }
  };
  const field = 'w-full rounded border border-input bg-white px-3 py-2 text-sm';
  return <Dialog open onOpenChange={open => { if (!open && !saving && !uploading) onClose(); }}><DialogContent data-asset-dialog="" aria-describedby="asset-request-description">
    <div className="asset-dialog-header"><DialogTitle>{$ui(kind === 'purchase' ? 'Request Purchase' : 'Request Repair')}</DialogTitle></div>
    <form className="asset-dialog-form" onSubmit={submit}><div className="asset-dialog-body space-y-4">
      <p id="asset-request-description" className="text-sm text-muted-foreground">{$ui('Submit to your BU approver first. Finance reviews the budget after BU approval. Inventory is registered only when purchased assets are received.')}</p>
      {!loading && !configured && <p role="alert" className="text-sm text-destructive">{$ui('Configure BU and Finance approvers for this business unit before submitting.')}</p>}
      <fieldset disabled={loading || saving || uploading} className="space-y-3">
        {kind === 'purchase' ? <label className="block space-y-1 text-sm"><span>{$ui('Category')}</span><select aria-label={$ui('Request category')} required value={category} onChange={event => { setCategory(event.target.value); setQuantity(1); }} className={field}><option value="">{$ui('Select category')}</option>{options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label> : <label className="block space-y-1 text-sm"><span>{$ui('Asset to repair')}</span><select aria-label={$ui('Asset to repair')} required value={selectedAsset} onChange={event => setAsset(event.target.value)} className={field}><option value="">{$ui('Select asset')}</option>{assets.filter(asset => asset.branch_id === branchId && asset.status !== 'retired').map(asset => <option key={asset.id} value={asset.id}>{asset.name} · {asset.asset_tag || asset.serial_number || asset.id}</option>)}</select><span className="text-xs text-muted-foreground">{$ui('Assigned assets must be returned before repair starts.')}</span></label>}
        {kind === 'purchase' && option?.manageQuantity && <label className="block space-y-1 text-sm"><span>{$ui('Quantity')}</span><input aria-label={$ui('Request quantity')} required type="number" min={1} max={100} step={1} value={quantity} onChange={event => setQuantity(Number(event.target.value))} className={field} /></label>}
        <div className="grid gap-3 sm:grid-cols-2"><label className="block space-y-1 text-sm"><span>{$ui('Estimated Total Cost')}</span><input aria-label={$ui('Estimated Total Cost')} required type="number" min={0} max="9999999999.99" step="0.01" value={cost} onChange={event => setCost(event.target.value)} className={field} /></label><label className="block space-y-1 text-sm"><span>{$ui('Currency')}</span><select aria-label={$ui('Request currency')} value={currency} onChange={event => setCurrency(event.target.value)} className={field}><option>USD</option><option>KHR</option></select></label></div>
        <label className="block space-y-1 text-sm"><span>{$ui('Required Date')}</span><input aria-label={$ui('Required Date')} type="date" value={date} onChange={event => setDate(event.target.value)} className={field} /></label>
        <label className="block space-y-1 text-sm"><span>{$ui(kind === 'repair' ? 'Problem / Repair Reason' : 'Purchase Reason')}</span><textarea aria-label={$ui('Request reason')} required maxLength={2000} rows={3} value={reason} onChange={event => setReason(event.target.value)} className={field} /></label>
        <label className="block space-y-1 text-sm"><span>{$ui('Attachments')}</span><input aria-label={$ui('Request attachment')} type="file" disabled={attachments.length >= 10} onChange={event => void upload(event.target.files?.[0])} className={field} /></label>
        {attachments.map((item, index) => <div key={`${item.url}-${index}`} className="flex items-center justify-between gap-3 text-sm"><span className="break-all">{item.name}</span><button type="button" onClick={() => setAttachments(previous => previous.filter((_, i) => i !== index))} className="text-destructive">{$ui('Remove')}</button></div>)}
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div><div className="asset-dialog-footer"><button type="submit" disabled={loading || saving || uploading || !configured} className="rounded bg-primary px-4 py-2 text-white disabled:opacity-50">{$ui(saving ? 'Submitting...' : 'Submit Request')}</button><button type="button" disabled={saving || uploading} onClick={onClose} className="rounded border border-input px-4 py-2">{$ui('Cancel')}</button></div></form>
  </DialogContent></Dialog>;
}
