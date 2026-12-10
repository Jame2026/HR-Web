import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { useUiText } from '@/hooks/useUiText';
import { api } from '@/shared/lib/apiClient';
import { toast } from '@/components/Toast';
import { AssetActionLabel } from '../shared/AssetActionLabel';
import { readAssetImportFile } from '../../readAssetImportFile';
import { formatAssetDate } from '../../assetDates';
import type { Employee, ITAsset } from '../../types';
import { personName } from './assignmentRecords';
import {
    assignmentBatches,
    downloadAssignmentImportTemplate,
    parseAssignmentImport,
    type AssignmentImportRow,
} from './importAssignments';

interface Props {
    employees: Employee[];
    assets: ITAsset[];
    onClose: () => void;
    /** Reloads asset data after the import. */
    onImported: () => Promise<void>;
}

/** Imports asset assignments (employee code + asset tag) from a CSV or XLSX file. */
export function ImportAssignmentsDialog({ employees, assets, onClose, onImported }: Props) {
    const $ui = useUiText();
    const [rows, setRows] = useState<AssignmentImportRow[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [saveErrors, setSaveErrors] = useState<string[]>([]);
    const [reading, setReading] = useState(false);
    const [saving, setSaving] = useState(false);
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

    const chooseFile = async (file?: File) => {
        if (!file || pending.current) return;
        const revision = ++request.current;
        setRows([]);
        setErrors([]);
        setSaveErrors([]);
        setFilename(file.name);
        setReading(true);
        try {
            if (!/\.(csv|xlsx)$/i.test(file.name)) throw new Error('Choose a CSV or XLSX file.');
            if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file smaller than 5 MB.');
            const workbook = await readAssetImportFile(await file.arrayBuffer());
            if (!mounted.current || revision !== request.current) return;
            const parsed = parseAssignmentImport(workbook.data, employees, assets, workbook.date1904);
            setRows(parsed.rows);
            setErrors(parsed.errors);
        } catch (error) {
            if (mounted.current && revision === request.current)
                setErrors([error instanceof Error ? error.message : 'Unable to read this file.']);
        } finally {
            if (mounted.current && revision === request.current) setReading(false);
        }
    };

    const save = async () => {
        if (pending.current || reading || !rows.length || errors.length) return;
        pending.current = true;
        setSaving(true);
        setSaveErrors([]);
        // One request per employee; a failure for one employee does not stop the others.
        const failed: string[] = [];
        const failedEmployees = new Set<string>();
        let saved = 0;
        for (const batch of assignmentBatches(rows)) {
            const name = personName(rows.find((row) => row.employee.id === batch.employee_id)?.employee) || batch.employee_id;
            try {
                await api.post('/it/assets/assignments', batch);
                saved += batch.assignments.length;
            } catch (error) {
                failed.push(`${name}: ${error instanceof Error ? error.message : 'Import failed.'}`);
                failedEmployees.add(batch.employee_id);
            }
        }
        try {
            if (saved) await onImported();
        } finally {
            pending.current = false;
            if (mounted.current) setSaving(false);
        }
        if (saved) toast($ui('Import Complete'), $ui('{{count}} assets assigned.', { count: saved }), 'success');
        if (!failed.length) onClose();
        else if (mounted.current) {
            // Keep only the rows that did not save, so they can be fixed and retried.
            setRows((current) => current.filter((row) => failedEmployees.has(row.employee.id)));
            setSaveErrors(failed);
        }
    };

    return (
        <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
            <DialogContent data-asset-dialog="" aria-describedby="assignment-import-description">
                <div className="asset-dialog-header">
                    <DialogTitle>{$ui('Import Asset Assignments')}</DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-4">
                    <p id="assignment-import-description" className="text-sm text-muted-foreground">
                        {$ui('Assign up to 100 available assets to employees from a CSV or XLSX file. Match employees by Employee Code and assets by Asset Tag ID. Dates use DD-MM-YYYY or YYYY-MM-DD.')}
                    </p>
                    <button type="button" onClick={downloadAssignmentImportTemplate} disabled={saving} className="text-sm text-primary underline">
                        {$ui('Download Excel template')}
                    </button>
                    <label className="block space-y-2 text-sm">
                        <span>{$ui('Assignment file')}</span>
                        <input
                            type="file"
                            accept=".csv,.xlsx"
                            disabled={saving}
                            onChange={(event) => void chooseFile(event.target.files?.[0])}
                            className="block w-full rounded-lg border border-input p-3"
                        />
                    </label>
                    {reading && <p role="status" className="text-sm">{$ui('Reading file...')}</p>}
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
                                {filename}: {$ui('{{count}} assignments ready', { count: rows.length })}
                            </p>
                            <div className="max-h-64 overflow-auto rounded-lg border border-border">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-muted">
                                        <tr>
                                            {['Employee', 'Asset', 'Assign Date', 'Assign For', 'Return Due Date'].map((label) => (
                                                <th key={label} className="whitespace-nowrap p-2">{$ui(label)}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((row) => (
                                            <tr key={row.line} className="border-t border-border">
                                                <td className="p-2">{personName(row.employee) || '—'}<span className="block text-xs text-muted-foreground">{row.employee.employee_code}</span></td>
                                                <td className="p-2">{row.asset.branch_model?.trim() || row.asset.name}<span className="block text-xs text-muted-foreground">{row.asset.asset_tag}</span></td>
                                                <td className="whitespace-nowrap p-2">{formatAssetDate(row.date)}</td>
                                                <td className="whitespace-nowrap p-2">{$ui(row.assignFor)}</td>
                                                <td className="whitespace-nowrap p-2">{row.toDate ? formatAssetDate(row.toDate) : $ui('Never')}</td>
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
                        <AssetActionLabel loading={saving}>{$ui('Import Assignments')}</AssetActionLabel>
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
