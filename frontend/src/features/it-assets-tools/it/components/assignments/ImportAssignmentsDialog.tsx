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
    downloadReturnImportTemplate,
    parseAssignmentImport,
    parseReturnImport,
    returnBatches,
    type AssignmentImportRow,
    type ReturnImportRow,
} from './importAssignments';

interface Props {
    /** assign: Asset Assignment import; return: Return Asset import. */
    mode: 'assign' | 'return';
    employees: Employee[];
    assets: ITAsset[];
    /** Return import: the open assignment of an asset (id and assign date). */
    currentAssignment?: (assetId: string) => { id?: string; date?: string } | undefined;
    onClose: () => void;
    /** Reloads asset data after the import. */
    onImported: () => Promise<void>;
}

type ImportRow = AssignmentImportRow | ReturnImportRow;

const TEXT = {
    assign: {
        title: 'Import Asset Assignments',
        description: 'Assign up to 100 available assets to employees from a CSV or XLSX file. Use the template or an Asset Assignment export: employees are matched by ID and assets by Asset Tag. Dates use DD-MM-YYYY or YYYY-MM-DD.',
        file: 'Assignment file',
        ready: '{{count}} assignments ready',
        done: '{{count}} assets assigned.',
        action: 'Import Assignments',
        columns: ['Employee', 'Asset', 'Assign Date', 'Assign For', 'Return Due Date'],
    },
    return: {
        title: 'Import Asset Returns',
        description: 'Return up to 100 assigned assets from a CSV or XLSX file. Use the template or a Return Asset export: employees are matched by ID and assets by Asset Tag. Dates use DD-MM-YYYY or YYYY-MM-DD.',
        file: 'Return file',
        ready: '{{count}} returns ready',
        done: '{{count}} assets returned.',
        action: 'Import Returns',
        columns: ['Employee', 'Asset', 'Return Date', 'Remark', 'Return Note'],
    },
} as const;

/** Imports asset assignments or returns (employee ID + asset tag) from a CSV or XLSX file. */
export function ImportAssignmentsDialog({ mode, employees, assets, currentAssignment = () => undefined, onClose, onImported }: Props) {
    const $ui = useUiText();
    const text = TEXT[mode];
    const [rows, setRows] = useState<ImportRow[]>([]);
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
            const parsed = mode === 'assign'
                ? parseAssignmentImport(workbook.data, employees, assets, workbook.date1904)
                : parseReturnImport(workbook.data, employees, assets, currentAssignment, workbook.date1904);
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
        // One request per employee (and, for returns, per date and remark); one failure does not stop the others.
        const batches = mode === 'assign'
            ? assignmentBatches(rows as AssignmentImportRow[]).map((body) => ({
                body, employeeId: body.employee_id, assetIds: body.assignments.map((item) => item.asset_id),
            }))
            : returnBatches(rows as ReturnImportRow[]).map((body) => ({
                body, employeeId: body.employee_id, assetIds: body.assets.map((item) => item.asset_id),
            }));
        const failed: string[] = [];
        const failedAssets = new Set<string>();
        let saved = 0;
        for (const { body, employeeId, assetIds } of batches) {
            const name = personName(rows.find((row) => row.employee.id === employeeId)?.employee) || employeeId;
            try {
                await api.post(mode === 'assign' ? '/it/assets/assignments' : '/it/assets/returns', body);
                saved += assetIds.length;
            } catch (error) {
                failed.push(`${name}: ${error instanceof Error ? error.message : 'Import failed.'}`);
                assetIds.forEach((id) => failedAssets.add(id));
            }
        }
        try {
            if (saved) await onImported();
        } finally {
            pending.current = false;
            if (mounted.current) setSaving(false);
        }
        if (saved) toast($ui('Import Complete'), $ui(text.done, { count: saved }), 'success');
        if (!failed.length) onClose();
        else if (mounted.current) {
            // Keep only the rows that did not save, so they can be fixed and retried.
            setRows((current) => current.filter((row) => failedAssets.has(row.asset.id)));
            setSaveErrors(failed);
        }
    };

    const detailCells = (row: ImportRow) => 'assignFor' in row
        ? [formatAssetDate(row.date), $ui(row.assignFor), row.toDate ? formatAssetDate(row.toDate) : $ui('Never')]
        : [formatAssetDate(row.date), row.remark, row.returnNote || '—'];

    return (
        <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
            <DialogContent data-asset-dialog="" aria-describedby="assignment-import-description">
                <div className="asset-dialog-header">
                    <DialogTitle>{$ui(text.title)}</DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-4">
                    <p id="assignment-import-description" className="text-sm text-muted-foreground">{$ui(text.description)}</p>
                    <button
                        type="button"
                        onClick={mode === 'assign' ? downloadAssignmentImportTemplate : downloadReturnImportTemplate}
                        disabled={saving}
                        className="text-sm text-primary underline"
                    >
                        {$ui('Download Excel template')}
                    </button>
                    <label className="block space-y-2 text-sm">
                        <span>{$ui(text.file)}</span>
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
                            <p className="text-sm">{filename}: {$ui(text.ready, { count: rows.length })}</p>
                            <div className="max-h-64 overflow-auto rounded-lg border border-border">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-muted">
                                        <tr>
                                            {text.columns.map((label) => <th key={label} className="whitespace-nowrap p-2">{$ui(label)}</th>)}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((row) => (
                                            <tr key={row.line} className="border-t border-border">
                                                <td className="p-2">{personName(row.employee) || '—'}<span className="block text-xs text-muted-foreground">{row.employee.employee_code}</span></td>
                                                <td className="p-2">{row.asset.branch_model?.trim() || row.asset.name}<span className="block text-xs text-muted-foreground">{row.asset.asset_tag}</span></td>
                                                {detailCells(row).map((cell, index) => <td key={index} className="p-2">{cell}</td>)}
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
                        <AssetActionLabel loading={saving}>{$ui(text.action)}</AssetActionLabel>
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
