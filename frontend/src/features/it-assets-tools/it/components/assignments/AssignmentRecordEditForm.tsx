import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { AssetActionLabel } from "../shared/AssetActionLabel";
import { useEffect, useMemo, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatEmployeeDesignation } from "@/shared/lib/employeeName";
import type { AssetRecordAttachment, AssetRecordEdit, Employee, ITAsset } from "../../types";
import { AssignmentAttachmentsField } from "./AssignmentAttachmentsField";
import { sameRecordAttachments } from "./assignmentAttachments";
import { AssetSelectionDialog } from "./AssetSelectionDialog";
import { useAssetPickerInventory } from '../../hooks/useAssetPickerInventory';
import {
    AssignmentEmployeeCard,
    AssignmentFieldRow,
    AssignmentFormHeader,
    AssignmentFormSection,
    formField,
    formTextarea,
} from "./assignmentFormLayout";
import { canReceiveAssets, employeeDisplayName, employeePickerOption, formatRecordDate, type AssignmentRecord } from "./assignmentRecords";

type AssignFor = NonNullable<AssetRecordEdit["assign_for"]>;

interface Props {
    record: AssignmentRecord;
    records: AssignmentRecord[];
    assets: ITAsset[];
    employees: Employee[];
    onSave: (record: AssignmentRecord, values: AssetRecordEdit) => Promise<boolean>;
    onClose: () => void;
}

/**
 * Edits an assignment/return record with the same flow and inputs as the create form.
 * Changing the employee or asset makes the server replace the record (undo + redo).
 */
export function AssignmentRecordEditForm({ record, records, assets: scopedAssets, employees, onSave, onClose }: Props) {
    const $ui = useUiText();
    const returning = record.kind === "Returned";
    const original = scopedAssets.find((asset) => asset.id === record.assetId);
    const returnRecord = record.assignmentId
        ? records.find((item) => item.kind === "Returned" && item.assignmentId === record.assignmentId)
        : undefined;
    // The server can only swap employee/asset while this record still drives the asset's current state.
    const lockReason = returning
        ? original?.employee_id
            ? "This asset was assigned again after this return, so employee and asset cannot be changed."
            : ""
        : returnRecord
          ? "This asset has been returned. Edit its return record to change the employee or asset."
          : !original || original.employee_id !== record.employeeId
            ? "This assignment is no longer active, so employee and asset cannot be changed."
            : "";
    const [employeeId, setEmployeeId] = useState(record.employeeId);
    const [assetId, setAssetId] = useState(record.assetId);
    const [date, setDate] = useState(record.date);
    const initialAttachments = record.attachments ?? [];
    const [remark, setRemark] = useState(record.remark);
    const [verificationNotes, setVerificationNotes] = useState(record.verificationNotes || '');
    const [attachments, setAttachments] = useState<AssetRecordAttachment[]>(initialAttachments);
    const [uploadingAttachments, setUploadingAttachments] = useState(false);
    const [assignFor, setAssignFor] = useState<AssignFor>((record.assignFor as AssignFor) || "Full Day");
    const [never, setNever] = useState(record.toDateNever !== false);
    const [toDate, setToDate] = useState(record.toDate?.slice(0, 10) || record.date);
    const [picker, setPicker] = useState(false);
    const inventory = useAssetPickerInventory(picker, scopedAssets);
    const assets = inventory.assets;
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const pending = useRef(false);
    const headingRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        headingRef.current?.focus();
    }, []);

    // Returns may involve former employees who still hold assets, like the create form.
    const employeeOptions = useMemo(() => {
        const options = new Map(employees.map((employee) => [employee.id, employee]));
        for (const asset of assets)
            if (asset.employee_id && asset.employees && !options.has(asset.employee_id))
                options.set(asset.employee_id, { ...asset.employees, department: asset.employees.department || "" } as Employee);
        return [...options.values()].filter(
            (employee) =>
                returning || employee.id === record.employeeId || canReceiveAssets(employee),
        );
    }, [assets, employees, returning, record.employeeId]);
    const employee = employeeOptions.find((item) => item.id === employeeId);
    const isOriginal = (id: string) => id === record.assetId && employeeId === record.employeeId;
    // Return: assets the employee holds now (+ this record's asset, which the edit would hand back first).
    const returnRows = assets.filter(
        (asset) => asset.employee_id === employeeId || (asset.id === record.assetId && employeeId === record.employeeId),
    );
    // Assign: unassigned inventory (+ this record's asset, which the edit would free first).
    const available = assets.filter(
        (asset) =>
            // Any business unit: assets may be assigned to employees of other units.
            asset.id === record.assetId || (!asset.employee_id && asset.status === "inventory"),
    );
    const selectedAsset = assets.find((asset) => asset.id === assetId);
    const openAssignment = (id: string) =>
        isOriginal(id) && returning
            ? records.find((item) => item.kind === "Assigned" && item.assignmentId === record.assignmentId)
            : records.find((item) => item.kind === "Assigned" && item.currentAsset?.id === id);
    const minDate = returning ? openAssignment(assetId)?.assignedDate || (isOriginal(assetId) ? record.assignedDate : "") : "";
    const maxDate = !returning && returnRecord ? returnRecord.date : "";
    const dateError = !date
        ? $ui("Date is required")
        : minDate && date < minDate
          ? $ui("Return date cannot be before the assignment date ({{value0}})", { value0: formatRecordDate(minDate) })
          : maxDate && date > maxDate
            ? $ui("Assignment date cannot be after the return date ({{value0}})", { value0: formatRecordDate(maxDate) })
            : !returning && !never && (!toDate || toDate < date)
              ? $ui("End date must be on or after the assignment date, or choose Never")
              : "";
    const changed =
        employeeId !== record.employeeId ||
        assetId !== record.assetId ||
        date !== record.date ||
        remark.trim() !== record.remark.trim() ||
        verificationNotes.trim() !== (record.verificationNotes || '').trim() ||
        !sameRecordAttachments(attachments, initialAttachments) ||
        (!returning &&
            (assignFor !== ((record.assignFor as AssignFor) || "Full Day") ||
                never !== (record.toDateNever !== false) ||
                (!never && toDate !== (record.toDate?.slice(0, 10) || ""))));

    const changeEmployee = (id: string) => {
        setEmployeeId(id);
        setError("");
        if (returning) {
            const held = assets.filter((asset) => asset.employee_id === id || (asset.id === record.assetId && id === record.employeeId));
            setAssetId(held.some((asset) => asset.id === record.assetId) ? record.assetId : held[0]?.id || "");
        }
    };
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (pending.current || uploadingAttachments) return;
        if (!employeeId || !assetId) {
            setError($ui("Select an employee and an asset."));
            return;
        }
        if (dateError || !remark.trim()) {
            setError(dateError || $ui("Enter valid dates and a remark."));
            return;
        }
        if (!changed) return;
        pending.current = true;
        setSaving(true);
        setError("");
        try {
            const saved = await onSave(record, {
                date,
                remark: remark.trim(),
                ...(returning ? { return_note: verificationNotes.trim() } : { assign_note: verificationNotes.trim() }),
                attachments,
                employee_id: employeeId,
                asset_id: assetId,
                ...(returning ? {} : { assign_for: assignFor, to_date_never: never, to_date: never ? null : toDate }),
            });
            if (saved) onClose();
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };

    const name = employee ? employeeDisplayName(employee) : record.employeeName;
    const locked = !!lockReason;
    const assetRows = returning ? returnRows : selectedAsset ? [selectedAsset] : [];
    const changeAssetButton = !returning ? (
        <button
            type="button"
            disabled={saving || locked || !employeeId}
            onClick={() => setPicker(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary disabled:opacity-50"
        >
            <i className="ri-swap-line" aria-hidden="true" />
            {$ui("Change Asset")}
        </button>
    ) : undefined;
    return (
        <div className="asset-page-enter min-w-0 space-y-5">
            <AssignmentFormHeader
                title={returning ? "Edit Asset Return" : "Edit Asset Assignment"}
                onBack={onClose}
                disabled={saving || uploadingAttachments}
                headingRef={headingRef}
            />
            <form onSubmit={submit} noValidate aria-busy={saving || uploadingAttachments} className="min-w-0 space-y-5">
                <fieldset disabled={saving || uploadingAttachments} className="min-w-0 space-y-5">
                    {locked && (
                        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                            {$ui(lockReason)}
                        </p>
                    )}
                    <AssignmentFormSection title="EMPLOYEE INFO" id="record-edit-employee-info">
                        <AssignmentFieldRow label="Employee Name" htmlFor="record-edit-employee" required>
                            <SearchableSelect
                                id="record-edit-employee"
                                required
                                disabled={locked || saving}
                                value={employeeId}
                                onChange={changeEmployee}
                                placeholder={$ui("Search...")}
                                options={employeeOptions.map((item) => employeePickerOption(item, formatEmployeeDesignation(item)))}
                            />
                        </AssignmentFieldRow>
                        {employee && <AssignmentEmployeeCard employee={employee} />}
                    </AssignmentFormSection>
                    <AssignmentFormSection title={returning ? "RETURN INFO" : "ASSIGN INFO"} id="record-edit-info">
                        <div className="space-y-[14px]">
                            {!returning && (
                                <AssignmentFieldRow label="Assign For">
                                    <div role="radiogroup" aria-label={$ui("Assign For")} className="flex flex-wrap gap-5">
                                        {(["Full Day", "Half Day", "Hourly"] as const).map((value) => (
                                            <label key={value} className="inline-flex items-center gap-2 text-sm">
                                                <input
                                                    type="radio"
                                                    name="record-edit-assign-for"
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
                            <AssignmentFieldRow label={returning ? "Return Date" : "From Date"} htmlFor="record-edit-date" required alignTop>
                                <div className="max-w-md space-y-1">
                                    <DatePickerDMY prefillTodayOnFocus={false}
                                        id="record-edit-date"
                                        required
                                        value={date}
                                        min={minDate || undefined}
                                        max={maxDate || undefined}
                                        aria-invalid={!!dateError}
                                        aria-describedby={dateError ? "record-edit-date-error" : undefined}
                                        onChange={(dateValue) => setDate(dateValue)}
                                        className={`${formField} pr-9 ${dateError ? "border-destructive" : ""}`}
                                    />
                                    {dateError && (
                                        <p id="record-edit-date-error" role="alert" className="text-xs text-destructive">
                                            {dateError}
                                        </p>
                                    )}
                                </div>
                            </AssignmentFieldRow>
                            {!returning && (
                                <AssignmentFieldRow label="To Date" required alignTop>
                                    <div role="radiogroup" aria-label={$ui("To Date")} className="max-w-md space-y-2">
                                        <label className="flex items-center gap-2 pt-2 text-sm">
                                            <input type="radio" name="record-edit-end" checked={never} onChange={() => setNever(true)} />
                                            {$ui("Never")}
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="record-edit-end"
                                                aria-label={$ui("Choose end date")}
                                                checked={!never}
                                                onChange={() => setNever(false)}
                                            />
                                            <label className="sr-only" htmlFor="record-edit-to-date">
                                                {$ui("To Date")}
                                            </label>
                                            <DatePickerDMY prefillTodayOnFocus={false}
                                                id="record-edit-to-date"
                                                required={!never}
                                                disabled={never || saving}
                                                min={date}
                                                value={toDate}
                                                onChange={(dateValue) => setToDate(dateValue)}
                                                className={`${formField} pr-9`}
                                            />
                                        </div>
                                    </div>
                                </AssignmentFieldRow>
                            )}
                            <AssignmentFieldRow label="Remark" htmlFor="record-edit-remark" required alignTop>
                                <div className="max-w-md space-y-1">
                                    <textarea
                                        id="record-edit-remark"
                                        required
                                        rows={4}
                                        maxLength={2000}
                                        value={remark}
                                        placeholder={$ui("Remark")}
                                        onChange={(event) => setRemark(event.target.value)}
                                        className={formTextarea}
                                    />
                                    <p className="text-right text-[11px] text-muted-foreground">{remark.length} / 2000</p>
                                </div>
                            </AssignmentFieldRow>
                            <AssignmentFieldRow label={returning ? 'Return Condition' : 'Assign Condition'} htmlFor="record-edit-verification-notes" alignTop>
                                <textarea id="record-edit-verification-notes" rows={3} maxLength={2000}
                                    value={verificationNotes} onChange={event => setVerificationNotes(event.target.value)}
                                    placeholder={$ui(returning ? 'e.g. Good condition. Charger and bag returned. Minor scratch on cover.' : 'e.g. Good condition. Charger and bag included. Verified at handover.')}
                                    className={`${formTextarea} max-w-md`} />
                            </AssignmentFieldRow>
                            <AssignmentAttachmentsField
                                attachments={attachments}
                                onChange={setAttachments}
                                disabled={saving}
                                onUploadingChange={setUploadingAttachments}
                                assetId={assetId || null}
                            />
                        </div>
                    </AssignmentFormSection>
                    <AssignmentFormSection title="ASSET INFO" id="record-edit-assets" headerExtra={changeAssetButton}>
                        <div className="max-w-full overflow-x-auto rounded-lg border border-border">
                            <table className="w-full min-w-[750px] text-left text-sm">
                                <thead className="bg-muted/40">
                                    <tr>
                                        {returning && <th className="w-10 p-3" aria-label={$ui("Select asset")} />}
                                        {(returning
                                            ? ["No.", "Asset Model", "Employee Name", "Assign Date", "Remark"]
                                            : ["No.", "Category", "Asset Model", "Purchase Date", "Description", "Condition"]
                                        ).map((title) => (
                                            <th key={title} className="p-3 font-medium">
                                                {$ui(title)}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {assetRows.map((asset, index) => {
                                        const assignment = openAssignment(asset.id);
                                        return (
                                            <tr key={asset.id} className="border-t border-border">
                                                {returning && (
                                                    <td className="p-3">
                                                        <input
                                                            type="radio"
                                                            name="record-edit-asset"
                                                            disabled={locked}
                                                            aria-label={`${$ui("Select asset")}: ${asset.name} · ${asset.asset_tag || asset.id}`}
                                                            checked={assetId === asset.id}
                                                            onChange={() => setAssetId(asset.id)}
                                                        />
                                                    </td>
                                                )}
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
                                                            <p className="mt-1 text-xs text-muted-foreground">{employee?.employee_code}</p>
                                                        </td>
                                                        <td className="whitespace-nowrap p-3">
                                                            {formatRecordDate(assignment?.assignedDate || "")}
                                                            {assignment?.assignFor && (
                                                                <p className="mt-1 text-xs text-primary">{$ui(assignment.assignFor)}</p>
                                                            )}
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {assignment?.toDateNever ? $ui("Never") : formatRecordDate(assignment?.toDate || "")}
                                                            </p>
                                                        </td>
                                                        <td className="p-3">{assignment?.remark || "—"}</td>
                                                    </>
                                                ) : (
                                                    <>
                                                        <td className="p-3">{asset.category || asset.type || "—"}</td>
                                                        <td className="p-3">
                                                            <p>{asset.name}</p>
                                                            <p className="mt-1 text-xs text-muted-foreground">{asset.asset_tag}</p>
                                                        </td>
                                                        <td className="whitespace-nowrap p-3">{formatRecordDate(asset.purchase_date || "")}</td>
                                                        <td className="p-3">{asset.description || "—"}</td>
                                                        <td className="p-3">{asset.condition || "—"}</td>
                                                    </>
                                                )}
                                            </tr>
                                        );
                                    })}
                                    {!assetRows.length && (
                                        <tr>
                                            <td colSpan={returning ? 6 : 6} className="p-8 text-center text-muted-foreground">
                                                {$ui(returning ? "This employee has no assigned assets" : "No records found")}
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
                        {$ui("Discard")}
                    </button>
                    <button
                        type="submit"
                        disabled={saving || uploadingAttachments || !changed || !!dateError || !employeeId || !assetId}
                        title={!changed ? $ui("No changes to save") : undefined}
                        className="inline-flex min-h-12 min-w-32 items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <AssetActionLabel loading={saving}>{$ui("Save")}</AssetActionLabel>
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
                    selectedIds={assetId ? [assetId] : []}
                    onSelect={(ids) => {
                        // Single-asset record: keep the newly picked asset if several are ticked.
                        const next = ids.find((id) => id !== assetId) ?? ids[0];
                        if (next) setAssetId(next);
                    }}
                    onClose={() => setPicker(false)}
                />
            )}
        </div>
    );
}
