import type { AssetFormState } from './types';

type WarrantyFields = Pick<AssetFormState, 'warranty_months' | 'warranty_years' | 'warranty_from' | 'warranty_to'>;
type WarrantyField = 'warranty_months' | 'warranty_from' | 'warranty_to';

export const WARRANTY_MONTHS_HEADER = 'Warranty Period (months)';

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

function shiftDays(value: string, days: number): string | null {
    const date = dateValue(value);
    if (!date) return null;
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

/** HR policy: the end date is inclusive, so N months from 03/12/2026 ends on 02/12/2028 (one day before). */
function warrantyEnd(from: string, months: number): string | null {
    if (months === 0) return dateValue(from) ? from : null;
    const end = shiftMonths(from, months);
    if (!end) return null;
    // When the target month is shorter (31 Jan + 1 month -> 28 Feb), the clamped day is already the last covered day.
    return Number(end.slice(8)) < Number(from.slice(8)) ? end : shiftDays(end, -1);
}

function warrantyStart(to: string, months: number): string | null {
    if (months === 0) return dateValue(to) ? to : null;
    const dayAfter = shiftDays(to, 1);
    return dayAfter && shiftMonths(dayAfter, -months);
}

/** Whole months covered by an inclusive from–to range. */
function wholeMonths(from: string, to: string): number | null {
    const start = dateValue(from),
        end = dateValue(to);
    if (!start || !end || end < start) return null;
    const last = new Date(end);
    last.setUTCDate(last.getUTCDate() + 1);
    let months = (last.getUTCFullYear() - start.getUTCFullYear()) * 12 + last.getUTCMonth() - start.getUTCMonth();
    while (months > 0 && warrantyEnd(from, months)! > to) months--;
    while (warrantyEnd(from, months + 1) && warrantyEnd(from, months + 1)! <= to) months++;
    return months;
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

/** Keep a new asset's warranty anchored to the purchase date while a period is set. */
export function updateInventoryPurchaseDate<T extends WarrantyFields & Pick<AssetFormState, 'purchase_date'>>(
    previous: T,
    purchaseDate: string,
): T {
    const next = { ...previous, purchase_date: purchaseDate };
    if (!purchaseDate || previous.warranty_months === '') return next;
    return updateWarrantyDates(next, 'warranty_from', purchaseDate);
}

/** Today's date (YYYY-MM-DD) in Cambodia, used as the default Warranty From. */
export function warrantyToday(now = new Date()): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Phnom_Penh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => parts.find((item) => item.type === type)!.value;
    return `${part('year')}-${part('month')}-${part('day')}`;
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
        next.warranty_from = warrantyToday(now);
    }
    if (field === 'warranty_to') {
        const duration = wholeMonths(next.warranty_from, value);
        if (duration !== null) next.warranty_months = duration;
        else if (!next.warranty_from && validMonths && value)
            next.warranty_from = warrantyStart(value, months!) ?? next.warranty_from;
    } else if (validMonths && next.warranty_from) {
        next.warranty_to = warrantyEnd(next.warranty_from, months!) ?? next.warranty_to;
    } else if (field === 'warranty_months' && validMonths && next.warranty_to) {
        next.warranty_from = warrantyStart(next.warranty_to, months!) ?? next.warranty_from;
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
