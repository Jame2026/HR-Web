export function assetToday(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** Display date as dd-mm-yyyy; keeps the stored calendar date without converting midnight through a local timezone. */
export function formatAssetDate(value?: string | null): string {
    if (!value) return '—';
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : '—';
}

/** Timestamp as dd-mm-yyyy HH:mm in the Cambodia timezone. */
export function formatAssetDateTime(value?: string | number | Date | null): string {
    if (value == null || value === '') return '—';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Phnom_Penh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).formatToParts(date).map((part) => [part.type, part.value]),
    );
    return `${parts.day}-${parts.month}-${parts.year} ${parts.hour}:${parts.minute}`;
}

/** "from – to" label for a date-range filter button. */
export function formatAssetDateRange(from?: string | null, to?: string | null): string {
    return `${from ? formatAssetDate(from) : '…'} – ${to ? formatAssetDate(to) : '…'}`;
}

/** Export date as dd-mm-yyyy (e.g. 05-12-2026). Timestamps use the Cambodia calendar day. */
export function formatExportDate(value?: string | null): string {
    if (!value) return '';
    const day = /^\d{4}-\d{2}-\d{2}$/.test(value.slice(0, 10)) && !value.includes('T')
        ? value.slice(0, 10)
        : new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' });
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
}
