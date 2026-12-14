import type { AssetHistoryEvent, Employee, ITAsset } from '../../types';
import { assetToday } from '../../assetDates';
import { buildAssignmentRecords, personName, type AssignmentRecord } from '../assignments/assignmentRecords';
import { getAssetTransfers, getEffectiveAssetLocation } from './assetTransferLocation';

export interface MovementCycle {
    assignment: AssignmentRecord;
    returned?: AssignmentRecord;
    current: boolean;
}

export function buildAssetMovements(assets: ITAsset[], history: AssetHistoryEvent[], employees: Employee[], today = assetToday()) {
    const records = buildAssignmentRecords(assets, history, employees);
    // Change Status records removed with Delete (an audit 'Record Deleted' change points at them).
    const deletedRecords = new Set(history.filter((event) => event.action === 'Record Deleted')
        .map((event) => event.metadata?.record_id).filter(Boolean));
    return assets.map((asset) => {
        const events = history.filter((event) => event.entity_id === asset.id)
            .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
        const registration = events.find((event) => event.action === 'Created');
        // Asset edits are not movements: the Registered card shows the latest edited values instead.
        const latestUpdate = events.filter((event) => event.action === 'Updated').at(-1);
        const lifecycle = events.filter((event) => ['Transfer Planned', 'Transfer Cancelled', 'Assigned'].includes(event.action));
        const last = lifecycle.at(-1);
        const pending = last?.action === 'Transfer Planned' ? last : undefined;
        const transfers = getAssetTransfers(events, history);
        const currentLocation = getEffectiveAssetLocation(asset, transfers, today);
        const statusChanges = transfers.filter((event) => !deletedRecords.has(event.id));
        const activity = events.filter(event =>
            (event.id !== pending?.id && ['Maintenance', 'Deleted', 'Transfer Cancelled', 'Transfer Planned'].includes(event.action)) ||
            (event.action === 'Status Change' && !event.metadata?.status_type)
        ).reverse();
        const rows = records.filter((row) => row.assetId === asset.id);
        const assignments = rows.filter((row) => row.kind === 'Assigned')
            .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
        const returns = rows.filter((row) => row.kind === 'Returned');
        const used = new Set<string>();
        const cycles: MovementCycle[] = assignments.map((assignment, index) => {
            // Match assignment IDs first; legacy records without IDs use a bounded employee/date match.
            const returned = returns.filter((row) => !used.has(row.id) && (
                assignment.assignmentId
                    ? row.assignmentId === assignment.assignmentId
                    : !row.assignmentId && row.employeeId === assignment.employeeId && row.date >= assignment.date &&
                      (!assignments[index + 1]?.date || row.date <= assignments[index + 1].date)
            )).sort((a, b) => a.date.localeCompare(b.date))[0];
            if (returned) used.add(returned.id);
            return { assignment, returned, current: false };
        });
        const current = cycles.filter((cycle) => !cycle.returned && cycle.assignment.employeeId === asset.employee_id).at(-1);
        if (current && asset.employee_id) current.current = true;
        // When each event happened, so older cards can show the BU/site the asset had at that time.
        const eventTimes = new Map(events.map((event) => [event.id, event.created_at]));
        return { asset, currentLocation, registration, latestUpdate, pending, cycles, statusChanges, activity, eventTimes,
            unmatchedReturns: returns.filter((row) => !used.has(row.id)).sort((a, b) => a.date.localeCompare(b.date)) };
    });
}

export type AssetMovement = ReturnType<typeof buildAssetMovements>[number];

export function movementHolder(movement: AssetMovement, employees: Employee[] = []) {
    const { asset, cycles } = movement;
    if (!asset.employee_id) return { name: '', department: '', division: '' };
    const employee = employees.find(item => item.id === asset.employee_id);
    const current = cycles.find(cycle => cycle.current)?.assignment;
    return {
        name: personName(employee) || personName(asset.employees) || current?.employeeName || '',
        department: employee?.department?.trim() || asset.employees?.department?.trim() || current?.department?.trim() || '',
        division: employee?.division?.trim() || asset.employees?.division?.trim() || '',
    };
}
