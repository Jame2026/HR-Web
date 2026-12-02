/** Preserve the stored calendar date without converting midnight through a local timezone. */
export function formatAssetDate(value?: string | null): string {
    if (!value) return '—';
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : '—';
}
