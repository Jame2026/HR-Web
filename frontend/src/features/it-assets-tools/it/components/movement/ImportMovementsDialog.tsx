import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { useUiText } from '@/hooks/useUiText';
import { api } from '@/shared/lib/apiClient';
import { toast } from '@/components/Toast';
import { AssetActionLabel } from '../shared/AssetActionLabel';
import { readAssetImportFile } from '../../readAssetImportFile';
import { formatAssetDate } from '../../assetDates';
import type { Branch, Employee, ITAsset } from '../../types';
import { personName } from '../assignments/assignmentRecords';
import { downloadMovementImportTemplate, parseMovementImport, type MovementImportRow, type MovementStatusType } from './importMovements';

interface Props {
    employees: Employee[];
    assets: ITAsset[];
    branches: Branch[];
    onClose: () => void;
    /** Reloads asset data after the import. */
    onImported: () => Promise<void>;
}

/** Imports Asset Movement rows: change status, assign and return, saved one by one oldest first. */
export function ImportMovementsDialog({ employees, assets, branches, onClose, onImported }: Props) {
    const $ui = useUiText();
    const [statusTypes, setStatusTypes] = useState<MovementStatusType[] | null>(null);
    const [rows, setRows] = useState<MovementImportRow[]>([]);
    const [skipped, setSkipped] = useState(0);
    const [errors, setErrors] = useState<string[]>([]);
    const [saveErrors, setSaveErrors] = useState<string[]>([]);
    const [reading, setReading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [progress, setProgress] = useState(0);
    const [filename, setFilename] = useState('');
    const request = useRef(0);
    const pending = useRef(false);
    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);
    // Change status rows are matched to these types by name.
    useEffect(() => {
        api.get<{ statusTypes: MovementStatusType[] }>('/it/assets/status-types')
            .then((data) => mounted.current && setStatusTypes(data.statusTypes || []))
            .catch(() => {
                if (!mounted.current) return;
                setStatusTypes([]);
                setErrors([$ui('Could not load change status types.')]);
            });
    }, [$ui]);

    const chooseFile = async (file?: File) => {
        if (!file || pending.current || !statusTypes) return;
        const revision = ++request.current;
        setRows([]);
        setSkipped(0);
        setErrors([]);
        setSaveErrors([]);
        setFilename(file.name);
        setReading(true);
        try {
            if (!/\.(csv|xlsx)$/i.test(file.name)) throw new Error('Choose a CSV or XLSX file.');
            if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file smaller than 5 MB.');
            const workbook = await readAssetImportFile(await file.arrayBuffer());
            if (!mounted.current || revision !== request.current) return;
            const parsed = parseMovementImport(workbook.data, { employees, assets, branches, statusTypes, date1904: workbook.date1904 });
            setRows(parsed.rows);
            setSkipped(parsed.skipped);
            setErrors(parsed.errors);
        } catch (error) {
            if (mounted.current && revision === request.current)
                setErrors([error instanceof Error ? error.message : 'Unable to read this file.']);
        } finally {
            if (mounted.current && revision === request.current) setReading(false);
        }
    };

    const saveRow = async (row: MovementImportRow, branchOf: Map<string, string | null>) => {
        if (row.kind === 'transfer') {
            await api.post('/it/assets/transfers', {
                asset_id: row.asset.id,
                type_id: row.typeId,
                effective_date: row.date,
                branch_id: row.branch!.id,
                site: row.site,
                ...(row.remark ? { remark: row.remark } : {}),
                attachments: [],
                expected_branch_id: branchOf.has(row.asset.id) ? branchOf.get(row.asset.id) : row.asset.branch_id,
            });
            branchOf.set(row.asset.id, row.branch!.id);
        } else if (row.kind === 'assign') {
            await api.post('/it/assets/assignments', {
                employee_id: row.employee!.id,
                assignments: [{
                    asset_id: row.asset.id,
                    date: row.date,
                    remark: row.remark,
                    assign_for: 'Full Day',
                    to_date_never: true,
                    to_date: null,
                    ...(row.note ? { assign_note: row.note } : {}),
                }],
            });
        } else {
            // The open assignment may have been created by an earlier row, so read it now.
            const open = await api.get<Array<{ id: string; employee_id: string | null }>>(
                `/it/assets/assignments?status=assigned&asset_id=${encodeURIComponent(row.asset.id)}`);
            await api.post('/it/assets/returns', {
                employee_id: row.employee!.id,
                date: row.date,
                remark: row.remark,
                assets: [{
                    asset_id: row.asset.id,
                    expected_assignment_id: (Array.isArray(open) ? open : []).find((cycle) => cycle.employee_id === row.employee!.id)?.id ?? null,
                    ...(row.note ? { return_note: row.note } : {}),
                }],
            });
        }
    };

    const save = async () => {
        if (pending.current || reading || !rows.length || errors.length) return;
        pending.current = true;
        setSaving(true);
        setSaveErrors([]);
        setProgress(0);
        const failed: string[] = [];
        const failedLines = new Set<number>();
        const blockedAssets = new Set<string>();
        const branchOf = new Map<string, string | null>();
        let saved = 0;
        // One at a time, oldest first: later rows of an asset depend on the earlier ones.
        for (const row of rows) {
            if (blockedAssets.has(row.asset.id)) {
                failed.push(`Row ${row.line}: ${$ui('Skipped because an earlier row for this asset failed.')}`);
                failedLines.add(row.line);
            } else {
                try {
                    await saveRow(row, branchOf);
                    saved++;
                } catch (error) {
                    failed.push(`Row ${row.line} (${row.asset.asset_tag}): ${error instanceof Error ? error.message : 'Import failed.'}`);
                    failedLines.add(row.line);
                    blockedAssets.add(row.asset.id);
                }
            }
            if (mounted.current) setProgress((value) => value + 1);
        }
        try {
            if (saved) await onImported();
        } finally {
            pending.current = false;
            if (mounted.current) setSaving(false);
        }
        if (saved) toast($ui('Import Complete'), $ui('{{count}} movements imported.', { count: saved }), 'success');
        if (!failed.length) onClose();
        else if (mounted.current) {
            setRows((current) => current.filter((row) => failedLines.has(row.line)));
            setSaveErrors(failed);
        }
    };

    const details = (row: MovementImportRow) => row.kind === 'transfer'
        ? `${row.branch?.name || ''} · ${row.site || ''}`
        : personName(row.employee) || row.employee?.employee_code || '—';

    return (
        <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
            <DialogContent data-asset-dialog="" aria-describedby="movement-import-description">
                <div className="asset-dialog-header">
                    <DialogTitle>{$ui('Import Asset Movements')}</DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-4">
                    <p id="movement-import-description" className="text-sm text-muted-foreground">
                        {$ui('Import up to 100 movements from a CSV or XLSX file, using the template or an Asset Movement export. Change status, Assigned and Returned rows are saved oldest first; Registered rows are skipped.')}
                    </p>
                    <button type="button" onClick={downloadMovementImportTemplate} disabled={saving} className="text-sm text-primary underline">
                        {$ui('Download Excel template')}
                    </button>
                    <label className="block space-y-2 text-sm">
                        <span>{$ui('Movement file')}</span>
                        <input
                            type="file"
                            accept=".csv,.xlsx"
                            disabled={saving || !statusTypes}
                            onChange={(event) => void chooseFile(event.target.files?.[0])}
                            className="block w-full rounded-lg border border-input p-3"
                        />
                    </label>
                    {(reading || !statusTypes) && <p role="status" className="text-sm">{$ui(reading ? 'Reading file...' : 'Loading...')}</p>}
                    {saving && <p role="status" className="text-sm">{$ui('Saving {{done}} of {{total}}...', { done: progress, total: rows.length })}</p>}
                    {!!(errors.length || saveErrors.length) && (
                        <div role="alert" className="max-h-40 overflow-auto rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                            <ul className="list-disc pl-4">
                                {[...errors, ...saveErrors].map((error, index) => <li key={index}>{error}</li>)}
                            </ul>
                        </div>
                    )}
                    {!!rows.length && (
                        <>
                            <p className="text-sm">
                                {filename}: {$ui('{{count}} movements ready', { count: rows.length })}
                                {!!skipped && ` · ${$ui('{{count}} Registered rows skipped', { count: skipped })}`}
                            </p>
                            <div className="max-h-64 overflow-auto rounded-lg border border-border">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-muted">
                                        <tr>
                                            {['Date', 'Movement', 'Asset', 'Employee / Destination', 'Remark'].map((label) => (
                                                <th key={label} className="whitespace-nowrap p-2">{$ui(label)}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((row) => (
                                            <tr key={row.line} className="border-t border-border">
                                                <td className="whitespace-nowrap p-2">{formatAssetDate(row.date)}</td>
                                                <td className="p-2">{row.movement}</td>
                                                <td className="p-2">{row.asset.branch_model?.trim() || row.asset.name}<span className="block text-xs text-muted-foreground">{row.asset.asset_tag}</span></td>
                                                <td className="p-2">{details(row)}</td>
                                                <td className="p-2">{row.remark || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
                <div className="asset-dialog-footer">
                    <button type="button" disabled={saving} onClick={onClose} className="rounded-lg border border-input px-4 py-2 text-sm">
                        {$ui('Cancel')}
                    </button>
                    <button
                        type="button"
                        disabled={reading || saving || !rows.length || !!errors.length}
                        onClick={() => void save()}
                        className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
                    >
                        <AssetActionLabel loading={saving}>{$ui('Import Movements')}</AssetActionLabel>
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
