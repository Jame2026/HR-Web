export interface ReportBreakdownRow {
    name: string;
    total: number;
    available: number;
    assigned: number;
    repair: number;
    value: CurrencyTotals;
}

/** Amounts per currency (USD, KHR, …); never summed across currencies. */
export type CurrencyTotals = Record<string, number>;

export function formatMoney(totals: CurrencyTotals) {
    const entries = Object.entries(totals);
    if (!entries.length) return '—';
    return entries
        .sort(([a], [b]) => (a === 'USD' ? -1 : b === 'USD' ? 1 : a.localeCompare(b)))
        .map(([currency, amount]) => `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
        .join(' · ');
}
