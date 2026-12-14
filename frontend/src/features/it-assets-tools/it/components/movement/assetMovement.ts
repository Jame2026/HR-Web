import type { AssetHistoryEvent, Employee, ITAsset } from '../../types';
import { assetToday } from '../../assetDates';
import { buildAssignmentRecords, personName, type AssignmentRecord } from '../assignments/assignmentRecords';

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
        // Asset Change Status entries (BU / site moves), newest first. Stored as 'Status Change' events
        // carrying a status type; plain status changes (e.g. maintenance) have none.
        const transfers = events.filter((event) => event.action === 'Status Change' && !!event.metadata?.status_type).map(event => {
                let revision = event.id;
                let metadata = { ...event.metadata };
                const seen = new Set<string>();
                while (!seen.has(revision)) {
                    seen.add(revision);
                    const change = history.find(item => item.action === 'Record Updated' &&
                        item.metadata?.record_id === event.id && item.metadata.previous_revision === revision);
                    if (!change) break;
                    metadata = { ...metadata, ...change.metadata };
                    revision = change.id;
                }
                return { ...event, metadata, revision };
            }).reverse();
        // Inventory immediately stores the destination. Walk back future moves that still account
        // for that location, including hidden audit records whose deletion did not undo the move.
        let currentLocation = { branchId: asset.branch_id, branchName: asset.branches?.name, site: asset.site };
        for (const { metadata } of transfers) {
            if (!metadata.effective_date || metadata.effective_date.slice(0, 10) <= today ||
                !Object.hasOwn(metadata, 'from_branch_id') || !Object.hasOwn(metadata, 'from_site') ||
                currentLocation.branchId !== metadata.to_branch_id ||
                (currentLocation.site ?? '') !== (metadata.to_site ?? '')) break;
            currentLocation = {
                branchId: metadata.from_branch_id ?? null,
                branchName: metadata.from_branch_name ?? undefined,
                site: metadata.from_site,
            };
        }
        const statusChanges = transfers.filter((event) => !deletedRecords.has(event.id));
        const eventIds = new Set(events.map(event => event.id));
        const activity = history.filter(event =>
            (event.entity_id === asset.id && (
                ['Maintenance', 'Deleted', 'Transfer Cancelled', 'Transfer Planned'].includes(event.action) && event.id !== pending?.id ||
                event.action === 'Status Change' && !event.metadata?.status_type
            )) ||
            (event.action === 'Record Deleted' &&
                !!event.metadata?.record_id && eventIds.has(event.metadata.record_id))
        ).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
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
