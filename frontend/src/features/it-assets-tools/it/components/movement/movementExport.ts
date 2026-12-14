import { formatExportDate } from '../../assetDates';
import type { AssetHistoryEvent, Branch, Employee } from '../../types';
import type { AssignmentRecord } from '../assignments/assignmentRecords';
import type { AssetMovement } from './assetMovement';
import { WARRANTY_MONTHS_HEADER, warrantyMonths } from '../../warrantyDates';

/**
 * Asset Movement export: the Asset Assignment layout plus Movement, From, To and Category.
 * One row per event (newest first within each asset); employee columns show the employee of that event.
 */
export const MOVEMENT_EXPORT_COLUMNS = ['No.', 'Date', 'Movement', 'From', 'To', 'ID', 'Employee Name', 'Division',
    'Department', 'Business Unit', 'Location', 'Assign Date', 'Return Date', 'Asset Model', 'Specs',
    'Category', 'Asset Tag', 'Use For', 'Serial Number', 'Asset Cost', 'Purchase Date', WARRANTY_MONTHS_HEADER, 'Condition', 'Remark', 'Condition Note'] as const;

/** Event type of a row; the Excel export colours the Movement text by type. */
export type MovementKind = 'register' | 'transfer' | 'assign' | 'return' | 'planned' | 'other';
export type MovementExportRow = Record<(typeof MOVEMENT_EXPORT_COLUMNS)[number], string | number>;

interface MovementEvent {
    kind: MovementKind;
    date: string;
    /** Tie-break for events on the same day: when the event was recorded. */
    recorded: string;
    movement: string;
    from: string;
    to: string;
    employee?: { id?: string; code: string; name: string; department: string };
    businessUnit: string;
    location: string;
    /** Assign and return rows: both dates of that assignment (return date blank while still assigned). */
    assignDate?: string;
    returnDate?: string;
    condition: string;
    remark: string;
    note: string;
}

const join = (...parts: Array<string | null | undefined>) => parts.map((part) => part?.trim()).filter(Boolean).join(' · ');
const day = (value?: string | null) => value?.slice(0, 10) || '';

/** All events of one asset: Registered, transfers, assigns, returns, planned assignment and other activity. */
function movementEvents(movement: AssetMovement, history: Map<string, AssetHistoryEvent>, currentBu: string): MovementEvent[] {
    const { asset, registration, cycles, unmatchedReturns, statusChanges, activity, pending } = movement;
    // BU and site the asset had at a time: the 'from' side of the first transfer after it, else today's values.
    const transfersOldestFirst = [...statusChanges].sort((a, b) => a.created_at.localeCompare(b.created_at));
    const placeAt = (when: string) => {
        const next = transfersOldestFirst.find((event) => event.created_at > when);
        return {
            bu: next?.metadata?.from_branch_name || (next ? '' : currentBu),
            site: next?.metadata?.from_site || (next ? '' : asset.site || ''),
        };
    };
    const recordTime = (record: AssignmentRecord) => (record.sourceId && history.get(record.sourceId)?.created_at) || record.date;
    const employeeOf = (record: AssignmentRecord) =>
        ({ id: record.employeeId, code: record.employeeCode, name: record.employeeName, department: record.department });
    // Name only: the employee code has its own ID column.
    const label = (record: AssignmentRecord) => record.employeeName || record.employeeCode;

    const events: MovementEvent[] = [];
    const registered = registration?.created_at || asset.created_at || '';
    const start = placeAt(registered);
    const startSite = registration?.metadata?.site || start.site;
    events.push({
        kind: 'register',
        date: day(registered),
        recorded: registered,
        movement: 'Registered',
        from: '—',
        to: join('Inventory', startSite),
        businessUnit: registration?.metadata?.asset_branch_name || start.bu,
        location: startSite,
        condition: registration?.metadata?.condition || asset.condition || '',
        remark: registration?.metadata?.remark?.trim() || '',
        note: registration?.metadata?.condition_notes?.trim() || '',
    });
    for (const event of statusChanges) {
        const meta = event.metadata;
        events.push({
            kind: 'transfer',
            date: day(meta?.effective_date || event.created_at),
            recorded: event.created_at,
            movement: meta?.status_type || 'Transfer',
            from: join(meta?.from_branch_name, meta?.from_site) || '—',
            to: join(meta?.to_branch_name, meta?.to_site) || '—',
            businessUnit: meta?.to_branch_name || meta?.from_branch_name || '',
            location: meta?.to_site || meta?.from_site || '',
            condition: meta?.condition || '',
            remark: meta?.remark?.trim() || '',
            note: '',
        });
    }
    const assignmentEvent = (record: AssignmentRecord, returned?: AssignmentRecord): MovementEvent => {
        const place = placeAt(recordTime(record));
        const site = record.assetSnapshot?.site || place.site;
        return {
            kind: 'assign',
            date: day(record.date),
            recorded: recordTime(record),
            movement: 'Assigned',
            from: join('Inventory', site),
            to: label(record),
            employee: employeeOf(record),
            businessUnit: record.assetSnapshot?.asset_branch_name || place.bu,
            location: site,
            assignDate: day(record.date),
            returnDate: day(returned?.date),
            condition: record.assignCondition || record.condition || '',
            remark: record.remark?.trim() || '',
            note: record.verificationNotes?.trim() || '',
        };
    };
    const returnEvent = (record: AssignmentRecord, assigned?: AssignmentRecord): MovementEvent => {
        const place = placeAt(recordTime(record));
        const site = record.assetSnapshot?.site || place.site;
        return {
            kind: 'return',
            assignDate: day(assigned?.date || record.assignedDate),
            returnDate: day(record.date),
            date: day(record.date),
            recorded: recordTime(record),
            movement: 'Returned',
            from: label(record),
            to: join('Inventory', site),
            employee: employeeOf(record),
            businessUnit: record.assetSnapshot?.asset_branch_name || place.bu,
            location: site,
            condition: record.condition || '',
            remark: record.remark?.trim() || '',
            note: record.verificationNotes?.trim() || '',
        };
    };
    for (const cycle of cycles) {
        events.push(assignmentEvent(cycle.assignment, cycle.returned));
        if (cycle.returned) events.push(returnEvent(cycle.returned, cycle.assignment));
    }
    unmatchedReturns.forEach((record) => events.push(returnEvent(record)));
    if (pending) {
        const meta = pending.metadata;
        events.push({
            kind: 'planned',
            date: day(meta?.effective_date || pending.created_at),
            recorded: pending.created_at,
            movement: 'Planned Assignment',
            from: join('Inventory', asset.site),
            to: meta?.employee_name || meta?.employee_code || '—',
            employee: meta?.employee_name || meta?.employee_code
                ? { id: meta?.employee_id || undefined, code: meta?.employee_code || '', name: meta?.employee_name || '', department: meta?.department || '' }
                : undefined,
            businessUnit: currentBu,
            location: meta?.site || asset.site || '',
            condition: meta?.condition || '',
            remark: meta?.remark?.trim() || '',
            note: '',
        });
    }
    for (const event of activity) {
        // Deleted records are audit entries, not movements of the asset.
        if (event.action === 'Record Deleted' || event.action === 'Deleted') continue;
        const place = placeAt(event.created_at);
        events.push({
            kind: 'other',
            date: day(event.metadata?.effective_date || event.created_at),
            recorded: event.created_at,
            movement: event.action,
            from: '—',
            to: event.action === 'Status Change' ? event.metadata?.asset_status || '—' : '—',
            businessUnit: place.bu,
            location: place.site,
            condition: event.metadata?.condition || '',
            remark: event.metadata?.remark?.trim() || event.description?.trim() || '',
            note: '',
        });
    }
    // Newest first: each new event sits above the older ones, Registered at the bottom.
    return events.sort((a, b) => b.date.localeCompare(a.date) || b.recorded.localeCompare(a.recorded));
}

/** Rows for the Asset Movement export; events outside from..to (when set) are left out. */
export function movementExportRows(
    movements: AssetMovement[],
    history: AssetHistoryEvent[],
    employees: Employee[],
    branches: Branch[],
    from = '',
    to = '',
): Array<{ kind: MovementKind; row: MovementExportRow }> {
    const historyById = new Map(history.map((event) => [event.id, event]));
    const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
    let no = 0;
    return movements.flatMap((movement) => {
        const { asset } = movement;
        const currentBu = asset.branches?.name || branches.find((branch) => branch.id === asset.branch_id)?.name || '';
        const model = asset.branch_model?.trim() || asset.name;
        const brand = asset.brand?.trim();
        return movementEvents(movement, historyById, currentBu)
            .filter((event) => (!from || event.date >= from) && (!to || event.date <= to))
            .map((event) => {
                const person = event.employee?.id ? employeeById.get(event.employee.id) : undefined;
                return { kind: event.kind, row: {
                    'No.': ++no,
                    Date: formatExportDate(event.date),
                    Movement: event.movement,
                    From: event.from,
                    To: event.to,
                    ID: event.employee?.code || '',
                    'Employee Name': event.employee?.name || '',
                    Division: person?.division?.trim() || '',
                    Department: event.employee?.department || person?.department?.trim() || '',
                    'Business Unit': event.businessUnit,
                    Location: event.location,
                    'Assign Date': formatExportDate(event.assignDate),
                    'Return Date': formatExportDate(event.returnDate),
                    'Asset Model': brand ? `${model} (${brand})` : model,
                    Specs: asset.specs?.trim() || '',
                    Category: asset.category || asset.type || '',
                    'Asset Tag': asset.asset_tag || '',
                    'Use For': asset.use_for?.trim() || '',
                    'Serial Number': asset.serial_number || '',
                    'Asset Cost': asset.price == null ? '' : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`,
                    'Purchase Date': formatExportDate(asset.purchase_date),
                    [WARRANTY_MONTHS_HEADER]: warrantyMonths(asset),
                    Condition: event.condition,
                    Remark: event.remark,
                    'Condition Note': event.note,
                } };
            });
    });
}
