import { AssetActionLabel } from "../shared/AssetActionLabel";
import { useMemo, useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { SearchableSelect } from '@/components/SearchableSelect';
import type {
    AssetBatchAssignment,
    AssetBatchReturn,
    AssetHistoryEvent,
    AssetRecordAttachment,
    AssetRecordInfo,
    Employee,
    ITAsset,
} from '../../types';
import { AssignmentAttachmentsField } from './AssignmentAttachmentsField';
import { canReceiveAssets, employeeDisplayName, employeePickerOption, buildAssignmentRecords, formatRecordDate } from './assignmentRecords';
import { AssetSelectionDialog } from './AssetSelectionDialog';
import { useAssetPickerInventory } from '../../hooks/useAssetPickerInventory';
import {
    AssignmentEmployeeCard,
    AssignmentFieldRow,
    AssignmentFormHeader,
    AssignmentFormSection,
    formField,
    formTextarea,
} from './assignmentFormLayout';
import { formatEmployeeDesignation } from '@/shared/lib/employeeName';

interface Props {
    mode: 'assign' | 'return';
    assets: ITAsset[];
    employees: Employee[];
    history: AssetHistoryEvent[];
    initialAssetIds?: string[];
    onClose: () => void;
    onSave: (mode: 'assign' | 'return', body: AssetBatchAssignment | AssetBatchReturn) => Promise<boolean>;
}
const today = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

function buildEmployeeOptions(assets: ITAsset[], employees: Employee[], returning: boolean): Employee[] {
    const options = new Map(employees.map((employee) => [employee.id, employee]));
    for (const asset of assets) {
        if (asset.employee_id && asset.employees && !options.has(asset.employee_id)) {
            options.set(asset.employee_id, { ...asset.employees, department: asset.employees.department || '' });
        }
    }
    return [...options.values()].filter((employee) => returning || canReceiveAssets(employee));
}

function getSubmissionError(params: {
    $ui: (key: string) => string;
    employee: Employee | undefined;
    selectedRows: ITAsset[];
    date: string;
    remark: string;
    returning: boolean;
    never: boolean;
    toDate: string;
    assignment: (id: string) => any;
}): string | null {
    if (!params.employee || !params.selectedRows.length) {
        return params.$ui('Select an employee and at least one asset.');
    }
    if (!params.date || !params.remark.trim() || (!params.returning && !params.never && (!params.toDate || params.toDate < params.date))) {
        return params.$ui('Enter valid dates and a remark.');
    }
    if (params.returning && params.selectedRows.some((asset) => {
        const record = params.assignment(asset.id);
        return Boolean(record?.assignedDate && params.date < record.assignedDate);
    })) {
        return params.$ui('Return date cannot be before the assignment date');
    }
    return null;
}

export function AssetAssignmentForm({
    mode,
    assets: scopedAssets,
    employees,
    history,
    initialAssetIds = [],
    onClose,
    onSave,
}: Readonly<Props>) {
    const $ui = useUiText();
    const returning = mode === 'return';
    const initialEmployeeId = returning
        ? scopedAssets.find((asset) => initialAssetIds.includes(asset.id))?.employee_id || ''
        : '';
    const [employeeId, setEmployeeId] = useState(initialEmployeeId);
    const [selectedIds, setSelectedIds] = useState(initialAssetIds);
    const [checkedIds, setCheckedIds] = useState<string[]>([]);
    const [date, setDate] = useState(today);
    const [toDate, setToDate] = useState(today);
    const [never, setNever] = useState(false);
    const [assignFor, setAssignFor] = useState<NonNullable<AssetRecordInfo['assign_for']>>('Full Day');
    const [remarkInput, setRemarkInput] = useState('');
    const [remarkEdited, setRemarkEdited] = useState(false);
    const [verificationNotes, setVerificationNotes] = useState('');
    const [attachments, setAttachments] = useState<AssetRecordAttachment[]>([]);
    const [uploadingAttachments, setUploadingAttachments] = useState(false);
    const [picker, setPicker] = useState(false);
    const inventory = useAssetPickerInventory(!returning && (picker || initialAssetIds.length > 0), scopedAssets);
    const assets = returning ? scopedAssets : inventory.assets;
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    // Include former employees with outstanding assets so offboarding returns remain possible.
    const employeeOptions = useMemo(() => buildEmployeeOptions(assets, employees, returning), [assets, employees, returning]);
    const employee = employeeOptions.find((item) => item.id === employeeId);
    const available = assets.filter(
        (asset) =>
            // Any business unit: assets may be assigned to employees of other units.
            !asset.employee_id && asset.status === 'inventory',
    );
    const rows = returning
        ? assets.filter((asset) => asset.employee_id === employeeId)
        : assets.filter((asset) => selectedIds.includes(asset.id));
    const records = useMemo(() => buildAssignmentRecords(assets, history, employees), [assets, history, employees]);
    const assignment = (id: string) =>
        records.find((record) => record.kind === 'Assigned' && record.currentAsset?.id === id);
    const selectedRows = rows.filter((asset) => selectedIds.includes(asset.id));
    // Returns start from the remarks recorded at assignment until the user types their own.
    const assignedRemark = returning
        ? [...new Set(selectedRows.map((asset) => assignment(asset.id)?.remark?.trim()).filter(Boolean))].join('\n')
        : '';
    const remark = remarkEdited || !returning ? remarkInput : assignedRemark;
    const selection = returning ? selectedIds : checkedIds;
    const allSelected = rows.length > 0 && rows.every((asset) => selection.includes(asset.id));
    const setSelection = returning ? setSelectedIds : setCheckedIds;
    const changeEmployee = (id: string) => {
        setEmployeeId(id);
        setCheckedIds([]);
        setError('');
        setSelectedIds((current) => returning
            ? assets.filter((asset) => asset.employee_id === id).map((asset) => asset.id)
            : current.filter((assetId) => available.some((asset) => asset.id === assetId)));
        setRemarkEdited(false);
        setRemarkInput('');
        setVerificationNotes('');
        if (returning || employeeId) setAttachments([]);
    };
    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending.current || uploadingAttachments) return;
        const validationError = getSubmissionError({
            $ui,
            employee,
            selectedRows,
            date,
            remark,
            returning,
            never,
            toDate,
            assignment,
        });
        if (validationError) {
            setError(validationError);
            return;
        }
        pending.current = true;
        setSaving(true);
        setError('');
        try {
            const saved = returning
                ? await onSave('return', {
                      employee_id: employeeId,
                      date,
                      remark: remark.trim(),
                      attachments,
                      assets: selectedRows.map((asset) => ({
                          asset_id: asset.id,
                          expected_assignment_id: assignment(asset.id)?.assignmentId ?? null,
                          return_note: verificationNotes.trim(),
                      })),
                  })
                : await onSave('assign', {
                      employee_id: employeeId,
                      assignments: selectedRows.map((asset) => ({
                          asset_id: asset.id,
                          date,
                          remark: remark.trim(),
                          assign_note: verificationNotes.trim(),
                          attachments,
                          assign_for: assignFor,
                          to_date_never: never,
                          to_date: never ? null : toDate,
                      })),
                  });
            if (saved) onClose();
            else setError($ui('Could not save. Review the error and try again.'));
        } catch (error_) {
            setError(error_ instanceof Error ? error_.message : $ui('Failed to update asset'));
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };
    const name = employee ? employeeDisplayName(employee) : '';
    const buttons = !returning ? (
        <div className="flex flex-wrap justify-end gap-2">
            <button
                type="button"
                disabled={saving || !checkedIds.length}
                onClick={() => {
                    setSelectedIds((ids) => ids.filter((id) => !checkedIds.includes(id)));
                    setCheckedIds([]);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-destructive px-3 py-1.5 text-xs font-medium text-destructive disabled:opacity-50"
            >
                <i className="ri-delete-bin-line" aria-hidden="true" />
                {$ui('Remove Asset')}
            </button>
            <button
                type="button"
                disabled={saving || !employeeId}
                onClick={() => setPicker(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary disabled:opacity-50"
            >
                <i className="ri-add-circle-line" aria-hidden="true" />
                {$ui('Add Asset')}
            </button>
        </div>
    ) : undefined;
    return (
        <div className="min-w-0 space-y-5">
            <AssignmentFormHeader
                title={returning ? 'Create Asset Return' : 'Create Asset Assignment'}
                onBack={onClose}
                disabled={saving || uploadingAttachments}
            />
            <form onSubmit={submit} aria-busy={saving || uploadingAttachments} className="min-w-0 space-y-5">
                <fieldset disabled={saving || uploadingAttachments} className="min-w-0 space-y-5">
                    <AssignmentFormSection title="EMPLOYEE INFO" id="assignment-employee-info">
                        <AssignmentFieldRow label="Employee Name" htmlFor="assignment-employee" required>
                            <SearchableSelect
                                id="assignment-employee"
                                showClear
                                required
                                value={employeeId}
                                onChange={changeEmployee}
                                placeholder={$ui('Search...')}
                                options={employeeOptions.map((item) => employeePickerOption(item, formatEmployeeDesignation(item)))}
                            />
                        </AssignmentFieldRow>
                        {employee && <AssignmentEmployeeCard employee={employee} />}
                    </AssignmentFormSection>
                    <AssignmentFormSection title={returning ? 'RETURN INFO' : 'ASSIGN INFO'} id="assignment-info">
                        <div className="space-y-[14px]">
                            {!returning && (
                                <AssignmentFieldRow label="Assign For">
                                    <div role="radiogroup" aria-label={$ui('Assign For')} className="flex flex-wrap gap-5">
                                        {(['Full Day', 'Half Day', 'Hourly'] as const).map((value) => (
                                            <label key={value} className="inline-flex items-center gap-2 text-sm">
                                                <input
                                                    type="radio"
                                                    name="assign-for"
                                                    value={value}
                                                    checked={assignFor === value}
                                                    onChange={() => setAssignFor(value)}
                                                />
                                                {$ui(value)}
                                            </label>
                                        ))}
                                    </div>
                                </AssignmentFieldRow>
                            )}
                            <AssignmentFieldRow label={returning ? 'Return Date' : 'From Date'} htmlFor="assignment-date" required>
                                <div className="w-full max-w-md">
                                    <DatePickerDMY
                                        id="assignment-date"
                                        required
                                        value={date}
                                        onChange={setDate}
                                        className={`${formField} pr-9`}
                                    />
                                </div>
                            </AssignmentFieldRow>
                            {!returning && (
                                <AssignmentFieldRow label="To Date" required alignTop>
                                    <div role="radiogroup" aria-label={$ui('To Date')} className="max-w-md space-y-2">
                                        <label className="flex items-center gap-2 pt-2 text-sm">
                                            <input
                                                type="radio"
                                                name="assignment-end"
                                                checked={never}
                                                onChange={() => setNever(true)}
                                            />
                                            {$ui('Never')}
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="assignment-end"
                                                aria-label={$ui('Choose end date')}
                                                checked={!never}
                                                onChange={() => setNever(false)}
                                            />
                                            <label className="sr-only" htmlFor="assignment-to-date">
                                                {$ui('To Date')}
                                            </label>
                                            <div className="min-w-0 flex-1">
                                                <DatePickerDMY
                                                    id="assignment-to-date"
                                                    required={!never}
                                                    disabled={never || saving}
                                                    min={date}
                                                    value={toDate}
                                                    onChange={setToDate}
                                                    className={`${formField} pr-9`}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </AssignmentFieldRow>
                            )}
                            <AssignmentFieldRow label="Remark" htmlFor="assignment-remark" required alignTop>
                                <textarea
                                    id="assignment-remark"
                                    required
                                    maxLength={2000}
                                    rows={4}
                                    value={remark}
                                    onChange={(event) => {
                                        setRemarkEdited(true);
                                        setRemarkInput(event.target.value);
                                    }}
                                    placeholder={$ui('Remark')}
                                    className={`${formTextarea} max-w-md`}
                                />
                            </AssignmentFieldRow>
                            <AssignmentFieldRow label={returning ? 'Return Condition' : 'Assign Condition'} htmlFor={returning ? 'return-verification-notes' : 'assignment-verification-notes'} alignTop>
                                <textarea
                                    id={returning ? 'return-verification-notes' : 'assignment-verification-notes'}
                                    rows={3}
                                    maxLength={2000}
                                    value={verificationNotes}
                                    onChange={event => setVerificationNotes(event.target.value)}
                                    placeholder={$ui(returning ? 'e.g. Good condition. Charger and bag returned. Minor scratch on cover.' : 'e.g. Good condition. Charger and bag included. Verified at handover.')}
                                    className={`${formTextarea} max-w-md`}
                                />
                            </AssignmentFieldRow>
                            <AssignmentAttachmentsField
                                attachments={attachments}
                                onChange={setAttachments}
                                disabled={saving}
                                onUploadingChange={setUploadingAttachments}
                                assetId={selectedIds.length === 1 ? selectedIds[0] : null}
                            />
                        </div>
                    </AssignmentFormSection>
                    <AssignmentFormSection title="ASSET INFO" id="assignment-assets" headerExtra={buttons}>
                        <div className="max-w-full overflow-x-auto rounded-lg border border-border">
                            <table className="w-full min-w-[750px] text-left text-sm">
                                <thead className="bg-muted/40">
                                    <tr>
                                        <th className="w-10 p-3">
                                            <input
                                                type="checkbox"
                                                aria-label={$ui('Select all assets')}
                                                checked={allSelected}
                                                ref={(node) => {
                                                    if (node)
                                                        node.indeterminate =
                                                            !allSelected &&
                                                            rows.some((asset) => selection.includes(asset.id));
                                                }}
                                                onChange={() =>
                                                    setSelection(allSelected ? [] : rows.map((asset) => asset.id))
                                                }
                                            />
                                        </th>
                                        {(returning
                                            ? ['No.', 'Asset Model', 'Employee Name', 'Assign Date', 'Remark']
                                            : ['No.', 'Category', 'Asset Model', 'Purchase Date', 'Description', 'Condition']
                                        ).map((title) => (
                                            <th key={title} className="p-3 font-medium">
                                                {$ui(title)}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((asset, index) => {
                                        const record = assignment(asset.id);
                                        return (
                                            <tr key={asset.id} className="border-t border-border">
                                                <td className="p-3">
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`${$ui('Select asset')}: ${asset.name} · ${asset.asset_tag || asset.id}`}
                                                        checked={selection.includes(asset.id)}
                                                        onChange={() =>
                                                            setSelection((ids) =>
                                                                ids.includes(asset.id)
                                                                    ? ids.filter((id) => id !== asset.id)
                                                                    : [...ids, asset.id],
                                                            )
                                                        }
                                                    />
                                                </td>
                                                <td className="p-3">{index + 1}</td>
                                                {returning ? (
                                                    <>
                                                        <td className="p-3">
                                                            <p>{asset.name}</p>
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {asset.category || asset.asset_tag}
                                                            </p>
                                                        </td>
                                                        <td className="p-3">
                                                            {name}
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {employee?.employee_code}
                                                            </p>
                                                        </td>
                                                        <td className="whitespace-nowrap p-3">
                                                            {formatRecordDate(record?.assignedDate || '')}
                                                            {record?.assignFor && (
                                                                <p className="mt-1 text-xs text-primary">
                                                                    {$ui(record.assignFor)}
                                                                </p>
                                                            )}
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {record?.toDateNever
                                                                    ? $ui('Never')
                                                                    : formatRecordDate(record?.toDate || '')}
                                                            </p>
                                                        </td>
                                                        <td className="p-3">{record?.remark || '—'}</td>
                                                    </>
                                                ) : (
                                                    <>
                                                        <td className="p-3">{asset.category || asset.type || '—'}</td>
                                                        <td className="p-3">
                                                            <p>{asset.name}</p>
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {asset.asset_tag}
                                                            </p>
                                                        </td>
                                                        <td className="whitespace-nowrap p-3">
                                                            {formatRecordDate(asset.purchase_date || '')}
                                                        </td>
                                                        <td className="p-3">{asset.description || '—'}</td>
                                                        <td className="p-3">{asset.condition || '—'}</td>
                                                    </>
                                                )}
                                            </tr>
                                        );
                                    })}
                                    {!rows.length && (
                                        <tr>
                                            <td
                                                colSpan={returning ? 6 : 7}
                                                className="p-8 text-center text-muted-foreground"
                                            >
                                                {$ui('No records found')}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </AssignmentFormSection>
                </fieldset>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <div className="flex flex-wrap items-center justify-end gap-3 rounded-lg border border-slate-200/80 bg-white p-4 pr-20 shadow-xs dark:border-border dark:bg-card sm:pl-6 sm:pr-24">
                    <button
                        type="button"
                        disabled={saving || uploadingAttachments}
                        onClick={onClose}
                        className="inline-flex min-h-12 min-w-32 items-center justify-center rounded-lg border border-input bg-muted px-6 py-3 text-base font-medium disabled:opacity-50"
                    >
                        {$ui('Discard')}
                    </button>
                    <button
                        type="submit"
                        disabled={saving || uploadingAttachments || !employeeId || !selectedRows.length}
                        className="inline-flex min-h-12 min-w-32 items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-medium text-primary-foreground disabled:opacity-50"
                    >
                        <AssetActionLabel loading={saving}>{$ui('Save')}</AssetActionLabel>
                    </button>
                </div>
            </form>
            {picker && (
                <AssetSelectionDialog
                    assets={available}
                    branches={inventory.branches}
                    loading={inventory.loading}
                    error={inventory.error}
                    onRetry={inventory.retry}
                    selectedIds={selectedIds}
                    onSelect={setSelectedIds}
                    onClose={() => setPicker(false)}
                />
            )}
        </div>
    );
}
