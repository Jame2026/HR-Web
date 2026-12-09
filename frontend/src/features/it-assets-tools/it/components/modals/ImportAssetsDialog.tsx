import { AssetActionLabel } from "../shared/AssetActionLabel";
import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { useUiText } from '@/hooks/useUiText';
import { api } from '@/shared/lib/apiClient';
import { readAssetImportFile } from '../../readAssetImportFile';
import { parseAssetImport, ASSET_IMPORT_HEADERS, type AssetImportRow } from '../../importAssets';
import type { AssetCategoryCardConfig } from '../../constants';
import type { ITAsset } from '../../types';
import { utils, writeFile } from '@/lib/xlsx';

interface Props {
    branchId: string;
    branchName: string;
    assets: ITAsset[];
    categories: AssetCategoryCardConfig[];
    onClose: () => void;
    onImported: () => Promise<void>;
}

export function ImportAssetsDialog({ branchId, branchName, assets, categories, onClose, onImported }: Props) {
    const $ui = useUiText();
    const [rows, setRows] = useState<AssetImportRow[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [saveError, setSaveError] = useState('');
    const [reading, setReading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [done, setDone] = useState(false);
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
        setSaveError('');
        setFilename(file.name);
        setReading(true);
        try {
            if (!/\.(csv|xlsx)$/i.test(file.name)) throw new Error('Choose a CSV or XLSX file.');
            if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file smaller than 5 MB.');
            const workbook = await readAssetImportFile(await file.arrayBuffer());
            if (!mounted.current || revision !== request.current) return;
            const parsed = parseAssetImport(
                workbook.data,
                assets.filter((asset) => asset.branch_id === branchId).map((asset) => asset.asset_tag),
                workbook.date1904,
                categories,
            );
            setRows(parsed.assets);
            setErrors(parsed.errors);
        } catch (error) {
            if (mounted.current && revision === request.current)
                setErrors([error instanceof Error ? error.message : 'Unable to read this file.']);
        } finally {
            if (mounted.current && revision === request.current) setReading(false);
        }
    };
    const downloadTemplate = () => {
        const workbook = utils.book_new();
        utils.book_append_sheet(workbook, utils.aoa_to_sheet([ASSET_IMPORT_HEADERS]), 'Assets');
        writeFile(workbook, 'asset_import_template.xlsx');
    };
    const save = async () => {
        if (pending.current || reading || !rows.length || errors.length || done) return;
        pending.current = true;
        setSaving(true);
        setSaveError('');
        try {
            await api.post('/it/assets/import', { branch_id: branchId, assets: rows });
            if (!mounted.current) return;
            setDone(true);
            await onImported();
            onClose();
        } catch (error) {
            if (mounted.current) setSaveError(error instanceof Error ? error.message : 'Import failed.');
        } finally {
            pending.current = false;
            if (mounted.current) setSaving(false);
        }
    };
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" aria-describedby="asset-import-description">
                <div className="asset-dialog-header">
                    <DialogTitle>{$ui('Import Assets')}</DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-4">
                    <p id="asset-import-description" className="text-sm text-muted-foreground">
                        {$ui('Import up to 100 unassigned assets into')} {branchName}.{' '}
                        {$ui('Choose a CSV or XLSX file. Dates must use YYYY-MM-DD. The first worksheet is imported.')}
                    </p>
                    <button
                        type="button"
                        onClick={downloadTemplate}
                        disabled={saving}
                        className="text-sm text-primary underline"
                    >
                        {$ui('Download Excel template')}
                    </button>
                    <label className="block space-y-2 text-sm">
                        <span>{$ui('Asset file')}</span>
                        <input
                            type="file"
                            accept=".csv,.xlsx"
                            disabled={saving || done}
                            onChange={(event) => void chooseFile(event.target.files?.[0])}
                            className="block w-full rounded-lg border border-input p-3"
                        />
                    </label>
                    {reading && (
                        <p role="status" className="text-sm">
                            {$ui('Reading file...')}
                        </p>
                    )}
                    {!!errors.length && (
                        <div
                            role="alert"
                            className="max-h-40 overflow-auto rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                        >
                            <ul className="list-disc pl-4">
                                {errors.map((error, index) => (
                                    <li key={index}>{$ui(error)}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {saveError && (
                        <p role="alert" className="text-sm text-destructive">
                            {$ui(saveError)}
                        </p>
                    )}
                    {!!rows.length && (
                        <>
                            <p className="text-sm">
                                {filename}: {rows.reduce((count, row) => count + (row.quantity || 1), 0)}{' '}
                                {$ui('physical units')}
                            </p>
                            <div className="max-h-64 overflow-auto rounded-lg border border-border">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-muted">
                                        <tr>
                                            {['Asset Model', 'Tag #', 'Category', 'Quantity', 'Status'].map((label) => (
                                                <th key={label} className="p-2">
                                                    {$ui(label)}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((row, index) => (
                                            <tr key={index} className="border-t border-border">
                                                <td className="p-2">{row.name || '—'}</td>
                                                <td className="p-2">{row.asset_tag || $ui('Automatic')}</td>
                                                <td className="p-2">{row.category || '—'}</td>
                                                <td className="p-2">{row.quantity || 1}</td>
                                                <td className="p-2">{$ui(row.status)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                    {done && <p role="status">{$ui('Assets imported successfully.')}</p>}
                </div>
                <div className="asset-dialog-footer">
                    <button
                        type="button"
                        disabled={saving}
                        onClick={onClose}
                        className="rounded-lg border border-input px-4 py-2 text-sm"
                    >
                        {$ui('Cancel')}
                    </button>
                    <button
                        type="button"
                        disabled={reading || saving || done || !rows.length || !!errors.length}
                        onClick={() => void save()}
                        className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
                    >
                        <AssetActionLabel loading={saving}>{$ui('Import Assets')}</AssetActionLabel>
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
