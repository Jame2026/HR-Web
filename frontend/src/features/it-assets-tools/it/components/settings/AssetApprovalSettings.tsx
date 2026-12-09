import { AssetActionLabel } from "../shared/AssetActionLabel";
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useEffect, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';
import { SearchableSelect } from '@/components/SearchableSelect';
interface User {
    id: string;
    name: string;
    email: string;
    role: string;
}
interface Settings {
    approval_mode?: 'AND' | 'OR';
    bu_user_id: string;
    finance_user_id: string;
    revision: string;
}
export function AssetApprovalSettings({ branchId, onSaved }: { branchId: string; onSaved?: () => void }) {
    const $ui = useUiText();
    const [data, setData] = useState<{ settings: Settings | null; candidates: User[]; canConfigure: boolean } | null>(
        null,
    );
    const [bu, setBu] = useState(''),
        [finance, setFinance] = useState('');
    const [mode, setMode] = useState<'AND' | 'OR'>('AND');
    const [saving, setSaving] = useState(false),
        [error, setError] = useState('');
    const [loading, setLoading] = useState(true),
        [reload, setReload] = useState(0);
    useEffect(() => {
        let cancelled = false;
        setData(null);
        setError('');
        setLoading(true);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        api.get<typeof data>(`/it/assets/approval-settings?branchId=${encodeURIComponent(branchId)}`, {
            signal: controller.signal,
        })
            .then((result) => {
                if (cancelled) return;
                if (!result) throw new Error('Unable to load approver settings. Please try again.');
                setData(result);
                setBu(result.settings?.bu_user_id || '');
                setFinance(result.settings?.finance_user_id || '');
                setMode(result.settings?.approval_mode || 'AND');
            })
            .catch((failure) => {
                if (!cancelled)
                    setError(
                        controller.signal.aborted
                            ? 'Loading approver settings timed out. Please try again.'
                            : failure.message,
                    );
            })
            .finally(() => {
                clearTimeout(timeout);
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
            clearTimeout(timeout);
            controller.abort();
        };
    }, [branchId, reload]);
    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!data || saving || !bu || !finance || bu === finance) return;
        setSaving(true);
        setError('');
        try {
            const result = await api.put<NonNullable<typeof data>>('/it/assets/approval-settings', {
                branch_id: branchId,
                expected_revision: data.settings?.revision ?? null,
                bu_user_id: bu,
                finance_user_id: finance,
                approval_mode: mode,
            });
            setData(result);
            onSaved?.();
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : 'Unable to save approvers');
        } finally {
            setSaving(false);
        }
    };
    const approver = (
        label: string,
        id: string,
        value: string,
        setter: (value: string) => void,
        searchPlaceholder: string,
    ) => (
        <div className="min-w-0 space-y-1 text-sm">
            <label htmlFor={id}>
                {$ui(label)}{' '}
                <span className="text-destructive" aria-hidden="true">
                    *
                </span>
                <span className="sr-only"> {$ui('(required)')}</span>
            </label>
            <SearchableSelect
                id={id}
                disabled={saving}
                value={value}
                onChange={setter}
                placeholder={$ui('Select approver')}
                searchPlaceholder={searchPlaceholder}
                buttonClassName="min-h-10 !text-sm"
                options={(data?.candidates || []).map((user) => ({
                    value: user.id,
                    label: `${user.name} · ${user.email} · ${user.role}`,
                }))}
            />
        </div>
    );
    return (
        <section aria-label={$ui('BU & Finance Approvers')} className="rounded-lg border border-border bg-white p-4">
            <h2 className="font-medium">{$ui('BU & Finance Approvers')}</h2>
            <p className="my-3 text-sm text-muted-foreground">
                {$ui(
                    'Assign two different active accounts per business unit. AND requires BU, then Finance approval. OR allows either approver to approve. Requesters cannot approve their own requests. Changes apply to new requests.',
                )}
            </p>
            <p className="mb-3 text-sm text-muted-foreground">
                {$ui(
                    'Rule changes also apply to pending requests before any approver responds. Requests that already received a response keep their existing rule.',
                )}
            </p>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {$ui(error)}
                    {!data && !loading && (
                        <button
                            type="button"
                            onClick={() => setReload((value) => value + 1)}
                            className="ml-3 underline"
                        >
                            {$ui('Retry')}
                        </button>
                    )}
                </p>
            )}
            {loading ? (
                <p role="status" className="text-sm">
                    {$ui('Loading...')}
                </p>
            ) : !data ? null : data.canConfigure ? (
                <form
                    onSubmit={save}
                    className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_100px_minmax(0,1fr)]"
                >
                    {approver('BU Approver', 'asset-bu-approver', bu, setBu, 'Search BU approvers...')}
                    <div className="space-y-1 text-sm">
                        <label htmlFor="asset-approval-mode">
                            {$ui('Rule')}{' '}
                            <span className="text-destructive" aria-hidden="true">
                                *
                            </span>
                        </label>
                        <AssetSelect
                            id="asset-approval-mode"
                            aria-label={$ui('Approval rule')}
                            value={mode}
                            disabled={saving}
                            onChange={(event) => setMode(event.target.value as 'AND' | 'OR')}
                            className="min-h-10 w-full rounded-lg border border-input bg-white px-2 text-sm"
                        >
                            <option value="AND">AND</option>
                            <option value="OR">OR</option>
                        </AssetSelect>
                    </div>
                    {approver(
                        'Finance Approver',
                        'asset-finance-approver',
                        finance,
                        setFinance,
                        'Search Finance approvers...',
                    )}
                    <p className="text-sm text-muted-foreground sm:col-span-3">
                        {$ui(
                            mode === 'AND'
                                ? 'Both must approve: BU first, then Finance.'
                                : 'Either may approve. One rejection keeps the request pending for the other approver; both rejections reject the request.',
                        )}
                    </p>
                    <button
                        disabled={saving || !bu || !finance || bu === finance}
                        type="submit"
                        className="w-fit justify-self-end rounded-lg bg-primary px-4 py-2 text-sm text-white disabled:opacity-50 sm:col-span-3"
                    >
                        <AssetActionLabel loading={saving}>{$ui('Save Approvers')}</AssetActionLabel>
                    </button>
                </form>
            ) : (
                <p className="text-sm">
                    {$ui(
                        data.settings
                            ? 'BU and Finance approvers are configured. Contact an administrator to change them.'
                            : 'No approvers are configured. Ask an administrator to select BU and Finance accounts.',
                    )}{' '}
                    {data.settings && `${$ui('Approval rule')}: ${data.settings.approval_mode || 'AND'}`}
                </p>
            )}
        </section>
    );
}
