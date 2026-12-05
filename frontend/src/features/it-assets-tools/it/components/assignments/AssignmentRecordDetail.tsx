import { useUiText } from "@/hooks/useUiText";
import type { AssignmentRecord } from "./assignmentRecords";
import { formatRecordDate } from "./assignmentRecords";

export function AssignmentRecordDetail({ record, onBack }: { record: AssignmentRecord; onBack: () => void }) {
    const $ui = useUiText();
    const fields = [
        ["Employee Code", record.employeeCode],
        ["Designation", record.position],
        ["Department", record.department],
        ["Employee Type", record.employmentType],
        ["Contract Type", record.contractType],
        ["Site", record.site],
        ["Joining Date", formatRecordDate(record.joinDate)],
    ];
    return (
        <div className="min-w-0 space-y-4">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-medium">
                    {$ui(record.kind === "Returned" ? "Detail Asset Return" : "Detail Asset Assignment")}
                </h2>
                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-2 rounded-lg border border-input bg-white px-3 py-2 text-xs hover:bg-accent"
                >
                    <i className="ri-arrow-left-line" aria-hidden="true" />
                    {$ui("Back")}
                </button>
            </div>
            <div className="min-w-0 space-y-6 rounded-lg border border-border bg-white p-4 sm:p-5">
                <section aria-labelledby="asset-employee-info">
                    <h3
                        id="asset-employee-info"
                        className="border-b border-border pb-3 text-xs font-medium text-primary"
                    >
                        {$ui("EMPLOYEE INFO")}
                    </h3>
                    <div className="mt-4 flex flex-col gap-5 rounded-lg border border-border p-4 sm:flex-row">
                        <div className="flex shrink-0 items-center gap-3 sm:w-40 sm:flex-col sm:items-start">
                            {record.avatarUrl ? (
                                <img src={record.avatarUrl} alt="" className="h-16 w-16 rounded-full object-cover" />
                            ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-lg text-primary">
                                    {record.employeeName
                                        .split(/\s+/)
                                        .map((word) => word[0])
                                        .slice(0, 2)
                                        .join("")}
                                </div>
                            )}
                            <p className="font-medium">{record.employeeName}</p>
                        </div>
                        <dl className="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {fields.map(([label, value]) => (
                                <div key={label}>
                                    <dt className="text-xs text-muted-foreground">{$ui(label)}</dt>
                                    <dd className="mt-1 break-words text-sm">{value || "—"}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </section>
                <section aria-labelledby="asset-record-info" className="min-w-0 space-y-4">
                    <h3 id="asset-record-info" className="border-b border-border pb-3 text-xs font-medium text-primary">
                        {$ui(record.kind === "Returned" ? "RETURN INFO" : "ASSIGNMENT INFO")}
                    </h3>
                    <dl className="grid grid-cols-[80px_minmax(0,1fr)] gap-3 text-sm">
                        <dt className="text-muted-foreground">{$ui("Remark")}</dt>
                        <dd className="whitespace-pre-wrap break-words">{record.remark || "—"}</dd>
                        {record.kind === 'Returned' && <>
                            <dt className="text-muted-foreground">{$ui('Condition & Accessories Verification Notes')}</dt>
                            <dd className="whitespace-pre-wrap break-words">{record.verificationNotes || '—'}</dd>
                        </>}
                        <dt className="text-muted-foreground">{$ui("Date")}</dt>
                        <dd>{formatRecordDate(record.date)}</dd>
                        {record.assignFor && (
                            <>
                                <dt className="text-muted-foreground">{$ui("Assign For")}</dt>
                                <dd>{$ui(record.assignFor)}</dd>
                            </>
                        )}
                        {(record.toDateNever !== undefined || record.toDate) && (
                            <>
                                <dt className="text-muted-foreground">{$ui("To Date")}</dt>
                                <dd>{record.toDateNever ? $ui("Never") : formatRecordDate(record.toDate || "")}</dd>
                            </>
                        )}
                    </dl>
                    <div className="relative max-w-full overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-border text-muted-foreground">
                                    {["No.", "Asset Model", "Employee Name", "Assign Date", "Remark"].map((label) => (
                                        <th key={label} className="px-3 py-3 font-medium">
                                            {$ui(label)}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="border-b border-border">
                                    <td className="px-3 py-3">1</td>
                                    <td className="min-w-40 px-3 py-3">
                                        <p>{record.assetName}</p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {record.category || record.assetTag}
                                        </p>
                                    </td>
                                    <td className="min-w-36 px-3 py-3">
                                        <p>{record.employeeName}</p>
                                        <p className="mt-1 text-xs text-muted-foreground">{record.employeeCode}</p>
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-3">
                                        {formatRecordDate(record.assignedDate)}
                                    </td>
                                    <td className="min-w-40 whitespace-pre-wrap break-words px-3 py-3">
                                        {record.remark || "—"}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </div>
    );
}
