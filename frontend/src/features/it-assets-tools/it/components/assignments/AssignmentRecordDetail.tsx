import { useUiText } from '@/hooks/useUiText';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import type { AssignmentRecord } from './assignmentRecords';
import { formatRecordDate } from './assignmentRecords';

export function AssignmentRecordDetail({ record, onBack }: { record: AssignmentRecord; onBack: () => void }) {
    const t = useUiText();
    const returning = record.kind === 'Returned';
    const snapshot = record.assetSnapshot;
    const model = snapshot?.branch_model?.trim() || record.assetName;
    const brand = snapshot?.brand?.trim();
    const initials = record.employeeName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('');
    const employeeFields = [
        ['Employee Code', record.employeeCode],
        ['Designation', record.position],
        ['Department', record.department],
        ['Business Unit (BU)', record.employeeBusinessUnit],
        ['Employee Type', record.employmentType],
        ['Contract Type', record.contractType],
        ['Joining Date', formatRecordDate(record.joinDate)],
    ];
    const dateFields = [
        [returning ? 'Return Date' : 'Assigned On', formatRecordDate(record.date)],
        ...(returning ? [['Assigned On', formatRecordDate(record.assignedDate)]] : []),
        ...(record.assignFor ? [['Assign For', t(record.assignFor)]] : []),
        ...(record.toDateNever !== undefined || record.toDate
            ? [['Return Due', record.toDateNever ? t('No end date') : formatRecordDate(record.toDate || '')]] : []),
    ];
    const assetFields = [
        ['Asset Tag ID', record.assetTag],
        ['Category', record.category],
        ['Condition', record.condition],
        ['Location', record.site],
    ];
    const valueFields = (fields: Array<Array<string | undefined>>) => fields.map(([label, value]) => (
        <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t(label || '')}</dt>
            <dd className="mt-1.5 text-[13px] leading-5 text-foreground [overflow-wrap:anywhere]">{value || '—'}</dd>
        </div>
    ));
    const heading = 'text-xs font-semibold uppercase tracking-wide text-primary';

    return (
        <div className="min-w-0 space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <h2 className="text-xl font-medium tracking-tight text-foreground">
                        {t(returning ? 'Asset Return Details' : 'Asset Assignment Details')}
                    </h2>
                    <StatusBadge status={record.status === 'Assigned' ? 'ASSIGNED' : record.status === 'Returned' ? 'COMPLETED' : 'UNKNOWN'}
                        label={t(record.status)} size="sm" />
                </div>
                <button type="button" onClick={onBack}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-input bg-card px-3 py-2 text-xs font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <i className="ri-arrow-left-line" aria-hidden="true" />{t('Back')}
                </button>
            </header>

            <div className="min-w-0 divide-y divide-border rounded-lg border border-border bg-card">
                <section aria-labelledby="asset-employee-info" className="min-w-0 p-4 sm:p-6">
                    <h3 id="asset-employee-info" className="border-b border-border pb-3 text-xs font-medium text-primary">{t('EMPLOYEE INFO')}</h3>
                    <div className="mt-4 flex flex-col gap-5 rounded-lg border border-border p-4 sm:flex-row">
                        <div className="flex shrink-0 items-center gap-3 sm:w-40 sm:flex-col sm:items-start">
                            {record.avatarUrl ? (
                                <img src={record.avatarUrl} alt="" className="h-32 w-32 shrink-0 rounded-full border border-border object-cover object-top sm:h-40 sm:w-40" />
                            ) : (
                                <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-full border border-border bg-primary/10 text-3xl text-primary sm:h-40 sm:w-40 sm:text-4xl">{initials}</div>
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="mb-4 text-base font-semibold text-foreground [overflow-wrap:anywhere]">{record.employeeName}</p>
                            <dl className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {employeeFields.map(([label, value]) => (
                                <div key={label}>
                                    <dt className="text-xs text-muted-foreground">{t(label || '')}</dt>
                                    <dd className="mt-1 break-words text-sm">{value || '—'}</dd>
                                </div>
                            ))}
                            </dl>
                        </div>
                    </div>
                </section>

                <section aria-labelledby="asset-record-info" className="min-w-0 p-4 sm:p-6">
                    <h3 id="asset-record-info" className={heading}>{t(returning ? 'RETURN INFO' : 'ASSIGNMENT INFO')}</h3>
                    <dl className="mt-5 grid min-w-0 grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
                        {valueFields(dateFields)}
                    </dl>
                    <dl className="mt-6 min-w-0 space-y-5 border-t border-border pt-5">
                        <div className="min-w-0">
                            <dt className="text-xs font-medium text-muted-foreground">{t('Remark')}</dt>
                            <dd className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-foreground [overflow-wrap:anywhere]">{record.remark || '—'}</dd>
                        </div>
                        {returning && <div className="min-w-0">
                            <dt className="text-xs font-medium leading-5 text-muted-foreground">{t('Condition & Accessories Verification Notes')}</dt>
                            <dd className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-foreground [overflow-wrap:anywhere]">{record.verificationNotes || '—'}</dd>
                        </div>}
                    </dl>
                </section>

                <section aria-labelledby="asset-record-asset-info" className="min-w-0 p-4 sm:p-6">
                    <h3 id="asset-record-asset-info" className={heading}>{t('ASSET INFO')}</h3>
                    <dl className="mt-5 grid min-w-0 grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
                        <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">{t('Brand & Model')}</dt>
                            <dd className="mt-1.5 text-[13px] font-medium leading-5 text-foreground [overflow-wrap:anywhere]">{brand ? `${model} (${brand})` : model || '—'}</dd>
                        </div>
                        <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">{t('Specs')}</dt>
                            <dd className="mt-1.5 whitespace-pre-wrap text-[13px] leading-5 text-foreground [overflow-wrap:anywhere]">{snapshot?.specs || '—'}</dd>
                        </div>
                    </dl>
                    <dl className="mt-5 grid min-w-0 grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
                        {valueFields(assetFields)}
                    </dl>
                </section>
            </div>
        </div>
    );
}
