import { useUiText } from '@/hooks/useUiText';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import type { AssignmentRecord } from './assignmentRecords';
import { formatRecordDate } from './assignmentRecords';
import { AssignmentEmployeeCard } from './assignmentFormLayout';
import { AssignmentAttachmentList } from './AssignmentAttachmentsField';
import type { Employee } from '../../types';

export function AssignmentRecordDetail({ record, employee, returnLocation, onBack }: {
    record: AssignmentRecord; employee?: Employee; returnLocation?: { businessUnit: string; location: string }; onBack: () => void;
}) {
    const t = useUiText();
    const returning = record.kind === 'Returned';
    const snapshot = record.assetSnapshot;
    const model = snapshot?.branch_model?.trim() || record.assetName;
    const brand = snapshot?.brand?.trim();
    const employeeInfo: Employee = {
        ...employee,
        id: record.employeeId,
        first_name: employee?.first_name || '',
        last_name: employee?.last_name || '',
        display_name: record.employeeName,
        employee_code: record.employeeCode || employee?.employee_code,
        department: record.department || employee?.department || '',
        position: record.position || employee?.position,
        avatar_url: record.avatarUrl || employee?.avatar_url,
        employment_type: record.employmentType || employee?.employment_type,
        join_date: record.joinDate || employee?.join_date,
        branches: record.employeeBusinessUnit ? { name: record.employeeBusinessUnit } : employee?.branches,
    };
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
        ...(returnLocation ? [['Business Unit (BU)', returnLocation.businessUnit]] : []),
        ['Location', returnLocation?.location ?? record.site],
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
                    <AssignmentEmployeeCard employee={employeeInfo} />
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
                    </dl>
                    <dl className={`mt-5 grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 ${returning ? 'lg:grid-cols-3' : ''}`}>
                        {returning && <div className="min-w-0">
                            <dt className="text-xs font-medium leading-5 text-muted-foreground">{t('Assign Condition')}</dt>
                            <dd className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-foreground [overflow-wrap:anywhere]">{record.assignCondition || '—'}</dd>
                        </div>}
                        <div className="min-w-0">
                            <dt className="text-xs font-medium leading-5 text-muted-foreground">{t(returning ? 'Return Condition' : 'Assign Condition')}</dt>
                            <dd className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-foreground [overflow-wrap:anywhere]">{record.verificationNotes || '—'}</dd>
                        </div>
                        <div className="min-w-0">
                            <dt className="text-xs font-medium leading-5 text-muted-foreground">{t('Condition Notes')}</dt>
                            <dd className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-foreground [overflow-wrap:anywhere]">{snapshot?.condition_notes || '—'}</dd>
                        </div>
                    </dl>
                    {(Boolean(record.attachments?.length) || Boolean(record.assignAttachments?.length)) && (
                        <dl className="mt-6 min-w-0 space-y-4 border-t border-border pt-5">
                            {returning && Boolean(record.assignAttachments?.length) && (
                                <div className="min-w-0">
                                    <dt className="mb-2 text-xs font-medium text-muted-foreground">{t('Assign Attachments')}</dt>
                                    <dd><AssignmentAttachmentList attachments={record.assignAttachments} /></dd>
                                </div>
                            )}
                            <div className="min-w-0">
                                <dt className="mb-2 text-xs font-medium text-muted-foreground">{t(returning ? 'Return Attachments' : 'Attachments')}</dt>
                                <dd><AssignmentAttachmentList attachments={record.attachments} /></dd>
                            </div>
                        </dl>
                    )}
                </section>

                <section aria-labelledby="asset-record-asset-info" className="min-w-0 p-4 sm:p-6">
                    <h3 id="asset-record-asset-info" className={heading}>{t('ASSET INFO')}</h3>
                    <dl className="mt-5 grid min-w-0 grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-3">
                        <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">{t('Brand & Model')}</dt>
                            <dd className="mt-1.5 text-[13px] font-medium leading-5 text-foreground [overflow-wrap:anywhere]">{brand ? `${model} (${brand})` : model || '—'}</dd>
                        </div>
                        <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">{t('Specs')}</dt>
                            <dd className="mt-1.5 whitespace-pre-wrap text-[13px] leading-5 text-foreground [overflow-wrap:anywhere]">{snapshot?.specs || '—'}</dd>
                        </div>
                        <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">{t('Accessory')}</dt>
                            <dd className="mt-1.5 whitespace-pre-wrap text-[13px] leading-5 text-foreground [overflow-wrap:anywhere]">{(snapshot && Object.hasOwn(snapshot, 'accessory') ? snapshot.accessory : record.currentAsset?.description) || '—'}</dd>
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
