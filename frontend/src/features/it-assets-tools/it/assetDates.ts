export function assetToday(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** Preserve the stored calendar date without converting midnight through a local timezone. */
export function formatAssetDate(value?: string | null): string {
    if (!value) return '—';
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : '—';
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
