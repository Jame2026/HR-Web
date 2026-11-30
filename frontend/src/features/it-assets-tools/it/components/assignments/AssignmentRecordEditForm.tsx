import { useEffect, useMemo, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatEmployeeDesignation, formatEmployeePosition } from "@/shared/lib/employeeName";
import type { AssetRecordEdit, Employee, ITAsset } from "../../types";
import { AssetSelectionDialog } from "./AssetSelectionDialog";
import { formatRecordDate, type AssignmentRecord } from "./assignmentRecords";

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
export function AssignmentRecordEditForm({ record, records, assets, employees, onSave, onClose }: Props) {
    const $ui = useUiText();
    const returning = record.kind === "Returned";
    const original = assets.find((asset) => asset.id === record.assetId);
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
    const [remark, setRemark] = useState(record.remark);
    const [assignFor, setAssignFor] = useState<AssignFor>((record.assignFor as AssignFor) || "Full Day");
    const [never, setNever] = useState(record.toDateNever !== false);
    const [toDate, setToDate] = useState(record.toDate?.slice(0, 10) || record.date);
    const [picker, setPicker] = useState(false);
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
                returning || employee.id === record.employeeId || !employee.status || employee.status === "active",
        );
    }, [assets, employees, returning, record.employeeId]);
    const employee = employeeOptions.find((item) => item.id === employeeId);
    const isOriginal = (id: string) => id === record.assetId && employeeId === record.employeeId;
    // Return: assets the employee holds now (+ this record's asset, which the edit would hand back first).
    const returnRows = assets.filter(
        (asset) => asset.employee_id === employeeId || (asset.id === record.assetId && employeeId === record.employeeId),
    );
    // Assign: inventory in the employee's branch (+ this record's asset, which the edit would free first).
    const available = assets.filter(
        (asset) =>
            (asset.id === record.assetId ||
                (!asset.employee_id && asset.status === "inventory")) &&
            (!asset.branch_id || !employee?.branch_id || asset.branch_id === employee.branch_id),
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
        if (pending.current) return;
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

    const field = "w-full rounded border border-input bg-white px-3 py-2 text-sm disabled:bg-muted";
    const row = "grid items-start gap-2 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-5";
    const label = "pt-2 text-sm sm:text-right";
    const heading = "border-b border-border pb-3 text-sm font-semibold text-primary";
    const name = employee ? `${employee.last_name} ${employee.first_name}` : record.employeeName;
    const locked = !!lockReason;
    const assetRows = returning ? returnRows : selectedAsset ? [selectedAsset] : [];
    return (
        <div className="asset-page-enter min-w-0 space-y-4">
            <div className="flex items-center justify-between gap-3">
                <h2 ref={headingRef} tabIndex={-1} className="text-xl font-medium outline-none">
                    {$ui(returning ? "Edit Asset Return" : "Edit Asset Assignment")}
                </h2>
                <button
                    type="button"
                    disabled={saving}
                    onClick={onClose}
                    className="rounded border border-input bg-white px-3 py-2 text-sm disabled:opacity-50"
                >
                    <i className="ri-arrow-left-line mr-1" aria-hidden="true" />
                    {$ui("Back")}
                </button>
            </div>
            <form
                onSubmit={submit}
                noValidate
                aria-busy={saving}
                className="min-w-0 space-y-7 rounded-lg border border-border bg-white p-4 sm:p-6"
            >
                <fieldset disabled={saving} className="min-w-0 space-y-7">
                    {locked && (
                        <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                            {$ui(lockReason)}
                        </p>
                    )}
                    <section aria-labelledby="record-edit-employee-info" className="space-y-4">
                        <h3 id="record-edit-employee-info" className={heading}>
                            {$ui("EMPLOYEE INFO")}
                        </h3>
                        <div className={`${row} mx-auto max-w-3xl`}>
                            <label htmlFor="record-edit-employee" className={label}>
                                {$ui("Employee Name")} <span className="text-destructive">*</span>
                            </label>
                            <SearchableSelect
                                id="record-edit-employee"
                                required
                                disabled={locked || saving}
                                value={employeeId}
                                onChange={changeEmployee}
                                placeholder={$ui("Search...")}
                                options={employeeOptions.map((item) => ({
                                    value: item.id,
                                    label: `${item.last_name} ${item.first_name}`,
                                    sublabel: [item.employee_code, item.department, formatEmployeeDesignation(item)]
                                        .filter(Boolean)
                                        .join(" · "),
                                }))}
                            />
                        </div>
                        {employee && (
                            <div className="flex flex-col gap-6 border border-border p-5 sm:flex-row sm:items-center">
                                <div className="flex shrink-0 flex-col items-center gap-2 sm:w-40">
                                    {employee.avatar_url ? (
                                        <img src={employee.avatar_url} alt="" className="h-24 w-24 rounded-full object-cover" />
                                    ) : (
                                        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-2xl text-primary">
                                            {name
                                                .split(/\s+/)
                                                .map((word) => word[0])
                                                .slice(0, 2)
                                                .join("")}
                                        </div>
                                    )}
                                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                                        {$ui(employee.status || "Assigned")}
                                    </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="mb-4 font-medium">{name}</p>
                                    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {[
                                            ["Employee Code", employee.employee_code],
                                            ["Supervisor", employee.line_manager],
                                            ["Site", employee.work_locations?.name],
                                            ["Designation", formatEmployeePosition(employee.position || employee.role, employee.employee_level)],
                                            ["Employee Type", employee.employment_type],
                                            ["Contract Type", employee.contract_type],
                                            ["Department", employee.department],
                                            ["Joining Date", formatRecordDate(employee.join_date || "")],
                                        ].map(([title, value]) => (
                                            <div key={title}>
                                                <dd className="break-words text-sm">{value || "—"}</dd>
                                                <dt className="mt-1 text-xs text-muted-foreground">{$ui(title!)}</dt>
                                            </div>
                                        ))}
                                    </dl>
                                </div>
                            </div>
                        )}
                    </section>
                    <section aria-labelledby="record-edit-info" className="min-w-0 space-y-5">
                        <h3 id="record-edit-info" className={heading}>
                            {$ui(returning ? "RETURN INFO" : "ASSIGN INFO")}
                        </h3>
                        <div className="mx-auto max-w-3xl space-y-4">
                            {!returning && (
                                <div className={row}>
                                    <span className={label}>{$ui("Assign For")}</span>
                                    <div role="radiogroup" aria-label={$ui("Assign For")} className="flex flex-wrap gap-5 pt-2">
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
                                </div>
                            )}
                            <div className={row}>
                                <label htmlFor="record-edit-date" className={label}>
                                    {$ui(returning ? "Return Date" : "From Date")} <span className="text-destructive">*</span>
                                </label>
                                <div className="min-w-0 space-y-1">
                                    <input
                                        id="record-edit-date"
                                        type="date"
                                        required
                                        value={date}
                                        min={minDate || undefined}
                                        max={maxDate || undefined}
                                        aria-invalid={!!dateError}
                                        aria-describedby={dateError ? "record-edit-date-error" : undefined}
                                        onChange={(event) => setDate(event.target.value)}
                                        className={`${field} ${dateError ? "border-destructive" : ""}`}
                                    />
                                    {dateError && (
                                        <p id="record-edit-date-error" role="alert" className="text-xs text-destructive">
                                            {dateError}
                                        </p>
                                    )}
                                </div>
                            </div>
                            {!returning && (
                                <div className={row}>
                                    <span className={label}>
                                        {$ui("To Date")} <span className="text-destructive">*</span>
                                    </span>
                                    <div role="radiogroup" aria-label={$ui("To Date")} className="space-y-3">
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
                                            <input
                                                id="record-edit-to-date"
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
                                <label htmlFor="record-edit-remark" className={label}>
                                    {$ui("Remark")} <span className="text-destructive">*</span>
                                </label>
                                <div className="min-w-0 space-y-1">
                                    <textarea
                                        id="record-edit-remark"
                                        required
                                        rows={4}
                                        maxLength={2000}
                                        value={remark}
                                        placeholder={$ui("Remark")}
                                        onChange={(event) => setRemark(event.target.value)}
                                        className={field}
                                    />
                                    <p className="text-right text-[11px] text-muted-foreground">{remark.length} / 2000</p>
                                </div>
                            </div>
                        </div>
                        {!returning && (
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={locked || !employeeId}
                                    onClick={() => setPicker(true)}
                                    className="rounded border border-primary px-3 py-2 text-sm text-primary disabled:opacity-50"
                                >
                                    <i className="ri-swap-line mr-1" aria-hidden="true" />
                                    {$ui("Change Asset")}
                                </button>
                            </div>
                        )}
                        <div className="max-w-full overflow-x-auto rounded border border-border">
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
                        disabled={saving || !changed || !!dateError || !employeeId || !assetId}
                        title={!changed ? $ui("No changes to save") : undefined}
                        className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <i className={saving ? "ri-loader-4-line animate-spin" : "ri-save-line"} aria-hidden="true" />
                        {$ui(saving ? "Saving..." : "Save")}
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={onClose}
                        className="rounded border border-input bg-muted px-4 py-2 text-sm disabled:opacity-50"
                    >
                        {$ui("Discard")}
                    </button>
                </div>
            </form>
            {picker && (
                <AssetSelectionDialog
                    assets={available}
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
