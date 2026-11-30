import { useMemo, useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { SearchableSelect } from '@/components/SearchableSelect';
import type {
    AssetBatchAssignment,
    AssetBatchReturn,
    AssetHistoryEvent,
    AssetRecordInfo,
    Employee,
    ITAsset,
} from '../../types';
import { buildAssignmentRecords, formatRecordDate } from './assignmentRecords';
import { AssetSelectionDialog } from './AssetSelectionDialog';
import { formatEmployeeDesignation, formatEmployeePosition } from '@/shared/lib/employeeName';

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

export function AssetAssignmentForm({
    mode,
    assets,
    employees,
    history,
    initialAssetIds = [],
    onClose,
    onSave,
}: Props) {
    const $ui = useUiText();
    const returning = mode === 'return';
    const initialEmployeeId = returning
        ? assets.find((asset) => initialAssetIds.includes(asset.id))?.employee_id || ''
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
    const [picker, setPicker] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    // Include former employees with outstanding assets so offboarding returns remain possible.
    const employeeOptions = useMemo(() => {
        const options = new Map(employees.map((employee) => [employee.id, employee]));
        for (const asset of assets)
            if (asset.employee_id && asset.employees && !options.has(asset.employee_id)) {
                options.set(asset.employee_id, { ...asset.employees, department: asset.employees.department || '' });
            }
        return [...options.values()].filter(
            (employee) => returning || !employee.status || employee.status === 'active',
        );
    }, [assets, employees, returning]);
    const employee = employeeOptions.find((item) => item.id === employeeId);
    const available = assets.filter(
        (asset) =>
            !asset.employee_id &&
            asset.status === 'inventory' &&
            (!asset.branch_id || !employee?.branch_id || asset.branch_id === employee.branch_id),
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
        setSelectedIds(returning ? assets.filter((asset) => asset.employee_id === id).map((asset) => asset.id) : []);
        setRemarkEdited(false);
        setRemarkInput('');
    };
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (pending.current) return;
        if (!employee || !selectedRows.length) {
            setError($ui('Select an employee and at least one asset.'));
            return;
        }
        if (!date || !remark.trim() || (!returning && !never && (!toDate || toDate < date))) {
            setError($ui('Enter valid dates and a remark.'));
            return;
        }
        if (
            returning &&
            selectedRows.some((asset) => {
                const record = assignment(asset.id);
                return record?.assignedDate && date < record.assignedDate;
            })
        ) {
            setError($ui('Return date cannot be before the assignment date'));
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
                      assets: selectedRows.map((asset) => ({
                          asset_id: asset.id,
                          expected_assignment_id: assignment(asset.id)?.assignmentId ?? null,
                      })),
                  })
                : await onSave('assign', {
                      employee_id: employeeId,
                      assignments: selectedRows.map((asset) => ({
                          asset_id: asset.id,
                          date,
                          remark: remark.trim(),
                          assign_for: assignFor,
                          to_date_never: never,
                          to_date: never ? null : toDate,
                      })),
                  });
            if (saved) onClose();
            else setError($ui('Could not save. Review the error and try again.'));
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : $ui('Failed to update asset'));
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };
    const field = 'w-full rounded border border-input bg-white px-3 py-2 text-sm disabled:bg-muted';
    const row = 'grid items-start gap-2 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-5';
    const label = 'pt-2 text-sm sm:text-right';
    const heading = 'border-b border-border pb-3 text-sm font-semibold text-primary';
    const name = employee ? `${employee.last_name} ${employee.first_name}` : '';
    return (
        <div className="min-w-0 space-y-4">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-medium">
                    {$ui(returning ? 'Create Asset Return' : 'Create Asset Assignment')}
                </h2>
                <button
                    type="button"
                    disabled={saving}
                    onClick={onClose}
                    className="rounded border border-input bg-white px-3 py-2 text-sm disabled:opacity-50"
                >
                    <i className="ri-arrow-left-line mr-1" aria-hidden="true" />
                    {$ui('Back')}
                </button>
            </div>
            <form
                onSubmit={submit}
                aria-busy={saving}
                className="min-w-0 space-y-7 rounded-lg border border-border bg-white p-4 sm:p-6"
            >
                <fieldset disabled={saving} className="min-w-0 space-y-7">
                    <section aria-labelledby="assignment-employee-info" className="space-y-4">
                        <h3 id="assignment-employee-info" className={heading}>
                            {$ui('EMPLOYEE INFO')}
                        </h3>
                        <div className={`${row} mx-auto max-w-3xl`}>
                            <label htmlFor="assignment-employee" className={label}>
                                {$ui('Employee Name')} <span className="text-destructive">*</span>
                            </label>
                            <SearchableSelect
                                id="assignment-employee"
                                showClear
                                required
                                value={employeeId}
                                onChange={changeEmployee}
                                placeholder={$ui('Search...')}
                                options={employeeOptions.map((item) => ({
                                    value: item.id,
                                    label: `${item.last_name} ${item.first_name}`,
                                    sublabel: [item.employee_code, item.department, formatEmployeeDesignation(item)]
                                        .filter(Boolean)
                                        .join(' · '),
                                }))}
                            />
                        </div>
                        {employee && (
                            <div className="flex flex-col gap-6 border border-border p-5 sm:flex-row sm:items-center">
                                <div className="flex shrink-0 flex-col items-center gap-2 sm:w-40">
                                    {employee.avatar_url ? (
                                        <img
                                            src={employee.avatar_url}
                                            alt=""
                                            className="h-24 w-24 rounded-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-2xl text-primary">
                                            {name
                                                .split(/\s+/)
                                                .map((word) => word[0])
                                                .slice(0, 2)
                                                .join('')}
                                        </div>
                                    )}
                                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                                        {$ui(employee.status || 'Assigned')}
                                    </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="mb-4 font-medium">{name}</p>
                                    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {[
                                            ['Employee Code', employee.employee_code],
                                            ['Supervisor', employee.line_manager],
                                            ['Site', employee.work_locations?.name],
                                            [
                                                'Designation',
                                                formatEmployeePosition(
                                                    employee.position || employee.role,
                                                    employee.employee_level,
                                                ),
                                            ],
                                            ['Employee Type', employee.employment_type],
                                            ['Contract Type', employee.contract_type],
                                            ['Department', employee.department],
                                            ['Joining Date', formatRecordDate(employee.join_date || '')],
                                        ].map(([title, value]) => (
                                            <div key={title}>
                                                <dd className="break-words text-sm">{value || '—'}</dd>
                                                <dt className="mt-1 text-xs text-muted-foreground">{$ui(title!)}</dt>
                                            </div>
                                        ))}
                                    </dl>
                                </div>
                            </div>
                        )}
                    </section>
                    <section aria-labelledby="assignment-info" className="min-w-0 space-y-5">
                        <h3 id="assignment-info" className={heading}>
                            {$ui(returning ? 'RETURN INFO' : 'ASSIGN INFO')}
                        </h3>
                        <div className="mx-auto max-w-3xl space-y-4">
                            {!returning && (
                                <div className={row}>
                                    <span className={label}>{$ui('Assign For')}</span>
                                    <div
                                        role="radiogroup"
                                        aria-label={$ui('Assign For')}
                                        className="flex flex-wrap gap-5 pt-2"
                                    >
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
                                </div>
                            )}
                            <div className={row}>
                                <label htmlFor="assignment-date" className={label}>
                                    {$ui(returning ? 'Return Date' : 'From Date')}{' '}
                                    <span className="text-destructive">*</span>
                                </label>
                                <input
                                    id="assignment-date"
                                    type="date"
                                    required
                                    value={date}
                                    onChange={(event) => setDate(event.target.value)}
                                    className={field}
                                />
                            </div>
                            {!returning && (
                                <div className={row}>
                                    <span className={label}>
                                        {$ui('To Date')} <span className="text-destructive">*</span>
                                    </span>
                                    <div role="radiogroup" aria-label={$ui('To Date')} className="space-y-3">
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
                                            <input
                                                id="assignment-to-date"
                                                type="date"
                                                required={!never}
                                                disabled={never || saving}
                                                min={date}
                                                value={toDate}
                                                onChange={(event) => setToDate(event.target.value)}
                                                className={field}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div className={row}>
                                <label htmlFor="assignment-remark" className={label}>
                                    {$ui('Remark')} <span className="text-destructive">*</span>
                                </label>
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
                                    className={field}
                                />
                            </div>
                        </div>
                        {!returning && (
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={!checkedIds.length}
                                    onClick={() => {
                                        setSelectedIds((ids) => ids.filter((id) => !checkedIds.includes(id)));
                                        setCheckedIds([]);
                                    }}
                                    className="rounded border border-destructive px-3 py-2 text-sm text-destructive disabled:opacity-50"
                                >
                                    <i className="ri-delete-bin-line mr-1" aria-hidden="true" />
                                    {$ui('Remove Asset')}
                                </button>
                                <button
                                    type="button"
                                    disabled={!employeeId}
                                    onClick={() => setPicker(true)}
                                    className="rounded border border-primary px-3 py-2 text-sm text-primary disabled:opacity-50"
                                >
                                    <i className="ri-add-circle-line mr-1" aria-hidden="true" />
                                    {$ui('Add Asset')}
                                </button>
                            </div>
                        )}
                        <div className="max-w-full overflow-x-auto rounded border border-border">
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
                    </section>
                </fieldset>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <div className="flex items-center gap-2 border-t border-border pt-5">
                    <button
                        type="submit"
                        disabled={saving || !employeeId || !selectedRows.length}
                        className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
                    >
                        <i className={saving ? 'ri-loader-4-line animate-spin' : 'ri-save-line'} aria-hidden="true" />
                        {$ui(saving ? 'Saving...' : 'Save')}
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={onClose}
                        className="rounded border border-input bg-muted px-4 py-2 text-sm disabled:opacity-50"
                    >
                        {$ui('Discard')}
                    </button>
                </div>
            </form>
            {picker && (
                <AssetSelectionDialog
                    assets={available}
                    selectedIds={selectedIds}
                    onSelect={setSelectedIds}
                    onClose={() => setPicker(false)}
                />
            )}
        </div>
    );
}
