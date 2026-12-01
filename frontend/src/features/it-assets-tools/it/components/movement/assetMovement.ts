import type { AssetHistoryEvent, Employee, ITAsset } from '../../types';
import { buildAssignmentRecords, type AssignmentRecord } from '../assignments/assignmentRecords';

export interface MovementCycle {
    assignment: AssignmentRecord;
    returned?: AssignmentRecord;
    current: boolean;
}

export function buildAssetMovements(assets: ITAsset[], history: AssetHistoryEvent[], employees: Employee[]) {
    const records = buildAssignmentRecords(assets, history, employees);
    return assets.map((asset) => {
        const events = history.filter((event) => event.entity_id === asset.id)
            .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
        const registration = events.find((event) => event.action === 'Created');
        const lifecycle = events.filter((event) => ['Transfer Planned', 'Transfer Cancelled', 'Assigned'].includes(event.action));
        const last = lifecycle.at(-1);
        const pending = last?.action === 'Transfer Planned' ? last : undefined;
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
        return { asset, registration, pending, cycles,
            unmatchedReturns: returns.filter((row) => !used.has(row.id)).sort((a, b) => a.date.localeCompare(b.date)) };
    });
}

export type AssetMovement = ReturnType<typeof buildAssetMovements>[number];
