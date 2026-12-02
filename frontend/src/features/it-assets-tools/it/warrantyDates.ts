import type { AssetFormState } from './types';

type WarrantyFields = Pick<AssetFormState, 'warranty_months' | 'warranty_years' | 'warranty_from' | 'warranty_to'>;
type WarrantyField = 'warranty_months' | 'warranty_from' | 'warranty_to';

function dateValue(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

/** Calendar months, clamped to the last valid day of the target month. */
function shiftMonths(value: string, months: number): string | null {
    const date = dateValue(value);
    if (!date) return null;
    const target = new Date(date);
    target.setUTCDate(1);
    target.setUTCMonth(date.getUTCMonth() + months);
    const year = target.getUTCFullYear();
    if (year < 1 || year > 9999) return null;
    const month = target.getUTCMonth();
    target.setUTCMonth(month + 1, 0);
    target.setUTCDate(Math.min(date.getUTCDate(), target.getUTCDate()));
    return target.toISOString().slice(0, 10);
}

function wholeMonths(from: string, to: string): number | null {
    const start = dateValue(from),
        end = dateValue(to);
    if (!start || !end || end < start) return null;
    const months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
    return shiftMonths(from, months)! > to ? months - 1 : months;
}

/** Existing exact dates preserve sub-year warranties; older year-only records remain compatible. */
export function warrantyMonths(record: {
    warranty_from?: string | null;
    warranty_to?: string | null;
    warranty_years?: number | null;
}): number | '' {
    const months = wholeMonths(record.warranty_from?.slice(0, 10) || '', record.warranty_to?.slice(0, 10) || '');
    return months ?? (record.warranty_years != null ? record.warranty_years * 12 : '');
}

/** The existing API stores whole years plus exact dates; months are restored from those dates on edit. */
export function warrantyPayload(form: WarrantyFields) {
    return {
        warranty_years: form.warranty_months === '' ? null : Math.floor(Number(form.warranty_months) / 12),
        warranty_from: form.warranty_from || null,
        warranty_to: form.warranty_to || null,
    };
}

/** Update from the edited field, preserving manually chosen exact end dates. */
export function updateWarrantyDates<T extends WarrantyFields>(
    previous: T,
    field: WarrantyField,
    value: string,
    now = new Date(),
): T {
    const next = { ...previous, [field]: value };
    const months = next.warranty_months === '' ? null : Number(next.warranty_months);
    const validMonths = months !== null && Number.isInteger(months) && months >= 0 && months <= 1200;
    if (field === 'warranty_months' && validMonths && !next.warranty_from && !next.warranty_to) {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Phnom_Penh',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(now);
        const part = (type: string) => parts.find((item) => item.type === type)!.value;
        next.warranty_from = `${part('year')}-${part('month')}-${part('day')}`;
    }
    if (field === 'warranty_to') {
        const duration = wholeMonths(next.warranty_from, value);
        if (duration !== null) next.warranty_months = duration;
        else if (!next.warranty_from && validMonths && value)
            next.warranty_from = shiftMonths(value, -months!) ?? next.warranty_from;
    } else if (validMonths && next.warranty_from) {
        next.warranty_to = shiftMonths(next.warranty_from, months!) ?? next.warranty_to;
    } else if (field === 'warranty_months' && validMonths && next.warranty_to) {
        next.warranty_from = shiftMonths(next.warranty_to, -months!) ?? next.warranty_from;
    } else if (field === 'warranty_from' && value) {
        const duration = wholeMonths(value, next.warranty_to);
        if (duration !== null) next.warranty_months = duration;
    }
    const resolved = Number(next.warranty_months);
    next.warranty_years =
        next.warranty_months === ''
            ? ''
            : Number.isInteger(resolved) && resolved >= 0
              ? Math.floor(resolved / 12)
              : previous.warranty_years;
    return next;
}
