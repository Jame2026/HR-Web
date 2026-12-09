import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { api } from '@/shared/lib/apiClient';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';
import { AssetSelect } from '../shared/AssetSelect';
import { canReceiveAssets, employeeDisplayName } from '../assignments/assignmentRecords';
import { warrantyToday } from '../../warrantyDates';
import { uploadFileToS3 } from '@/lib/s3-storage';
import { AssetDocumentSubsection } from '../modals/AssetModalAttachmentSection';
import type { AssetMovement } from './assetMovement';
import type { MovementAction } from './AssetMovementCard';
import type { AssetMovementPageProps } from './AssetMovementPage';

export function AssetMovementDialog({ mode, movement, employees, onSaveBatch, onChanged, onClose }: {
    mode: MovementAction; movement: AssetMovement; onClose: () => void;
} & Pick<AssetMovementPageProps, 'employees' | 'onSaveBatch' | 'onChanged'>) {
    const $ui = useUiText();
    const { asset, pending, cycles } = movement;
    const [employeeId, setEmployeeId] = useState(pending?.metadata?.employee_id || '');
    const [date, setDate] = useState(mode === 'plan' ? pending?.metadata?.effective_date || warrantyToday() : warrantyToday());
    const [remark, setRemark] = useState(mode === 'plan' ? pending?.metadata?.remark || '' : '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const busy = useRef(false);
    // Keep the revision captured when opening so a background refresh cannot overwrite another user's plan.
    const revision = useRef(pending?.id ?? null);
    const current = useRef(cycles.find((cycle) => cycle.current)?.assignment).current;
    const holderId = useRef(asset.employee_id).current;
    const returning = mode === 'return';
    const cancelling = mode === 'cancel';
    const title = cancelling ? 'Cancel plan' : mode === 'plan' ? 'Plan next recipient' : returning ? 'Return Asset' : 'Assign Asset';
    const options = employees.filter((employee) => canReceiveAssets(employee) && employee.id !== asset.employee_id);
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (busy.current) return;
        if (!cancelling && (!date || ((mode === 'plan' || mode === 'assign') && !options.some((employee) => employee.id === employeeId)))) {
            setError($ui('Select an employee and a valid date.')); return;
        }
        if (returning && current?.date && date < current.date) {
            setError($ui('Return date cannot be before the assignment date')); return;
        }
        if (mode === 'plan' && date < warrantyToday()) {
            setError($ui('Planned assignment date cannot be in the past')); return;
        }
        busy.current = true;
        setSaving(true); setError('');
        try {
            if (mode === 'plan' || cancelling) {
                const url = `/it/assets/${encodeURIComponent(asset.id)}/movement-plan`;
                if (cancelling) await api.delete(url, { body: JSON.stringify({ expected_revision: revision.current }) });
                else await api.put(url, { expected_revision: revision.current, employee_id: employeeId, date, remark: remark.trim() });
                await onChanged();
            } else {
                const saved = returning
                    ? await onSaveBatch('return', { employee_id: holderId!, date, remark: remark.trim(),
                        assets: [{ asset_id: asset.id, expected_assignment_id: current?.assignmentId ?? null }] })
                    : await onSaveBatch('assign', { employee_id: employeeId, assignments: [{ asset_id: asset.id,
                        date, remark: remark.trim(), assign_for: 'Full Day', to_date_never: true, to_date: null }] });
                if (!saved) throw new Error($ui('Could not save. Refresh and try again.'));
            }
            onClose();
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : $ui('Failed to update asset'));
        } finally { busy.current = false; setSaving(false); }
    };
    const input = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm';
    return <Dialog open onOpenChange={(open) => { if (!open && !busy.current) onClose(); }}>
        <DialogContent data-asset-dialog="" onEscapeKeyDown={(event) => { if (saving) event.preventDefault(); }}
            onPointerDownOutside={(event) => { if (saving) event.preventDefault(); }}>
            <DialogHeader><DialogTitle>{$ui(title)}</DialogTitle>
                <DialogDescription>{asset.branch_model || asset.name} · {asset.asset_tag}</DialogDescription></DialogHeader>
            <form onSubmit={submit} className="space-y-4" aria-busy={saving}>
                <fieldset disabled={saving} className="space-y-4">
                    {cancelling ? <p className="text-sm">{$ui('Remove the pending next recipient for this asset?')}</p> : <>
                        {returning ? <p className="rounded-lg bg-muted p-3 text-sm">{$ui('Current holder')}: {current?.employeeName || '—'}</p> :
                            <div className="space-y-2"><label htmlFor="movement-employee" className="text-sm font-medium">{$ui(mode === 'plan' ? 'Next recipient' : 'Employee')} *</label>
                                <AssetSelect id="movement-employee" value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} required>
                                    <option value="">{$ui('Select employee')}</option>
                                    {options.map((employee) => <option key={employee.id} value={employee.id}>
                                        {[employeeDisplayName(employee), employee.employee_code, employee.department].filter(Boolean).join(' · ')}
                                    </option>)}
                                </AssetSelect>
                            </div>}
                        <div className="space-y-2"><label htmlFor="movement-date" className="text-sm font-medium">{$ui(mode === 'plan' ? 'Planned assignment' : returning ? 'Return Date' : 'Assigned Date')} *</label>
                            <DatePickerDMY prefillTodayOnFocus={false} id="movement-date" required className={`${input} pr-9`} value={date}
                                min={mode === 'plan' ? warrantyToday() : returning ? current?.date : undefined}
                                onChange={(dateValue) => setDate(dateValue)} /></div>
                        <div className="space-y-2"><label htmlFor="movement-remark" className="text-sm font-medium">{$ui('Remarks')}{mode !== 'plan' && ' *'}</label>
                            <textarea id="movement-remark" required={mode !== 'plan'} maxLength={2000} rows={3} className={input}
                                value={remark} onChange={(event) => setRemark(event.target.value)} /></div>
                        {mode === 'plan' && <p className="text-xs text-muted-foreground">{$ui('The recipient stays pending until the asset is returned and the actual assignment is recorded.')}</p>}
                    </>}
                </fieldset>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <div className="flex justify-end gap-2 border-t border-border pt-4">
                    <button type="button" disabled={saving} onClick={onClose} className="rounded-lg border border-input px-4 py-2 text-sm disabled:opacity-50">{$ui('Cancel')}</button>
                    <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">
                        {saving && <i className="ri-loader-4-line animate-spin" aria-hidden="true" />}
                        {$ui(cancelling ? 'Cancel plan' : mode === 'plan' ? 'Save plan' : returning ? 'Confirm return' : 'Confirm assignment')}
                    </button>
                </div>
            </form>
        </DialogContent>
    </Dialog>;
}
