import type { audit_logs, Prisma } from '@prisma/client';
import { assetAssignmentView, type AssetAssignmentView } from '../../assets/services/asset-assignment-view.js';

type AssignmentReader = Pick<Prisma.TransactionClient, 'it_asset_assignments'>;

/** Enrich already-authorized events without modifying their original audit snapshots. */
export async function withAssignmentRecords(
    client: AssignmentReader,
    history: audit_logs[],
): Promise<Array<audit_logs & { assignment_record?: AssetAssignmentView }>> {
    const eventIds = history
        .filter(event => event.action === 'Assigned' || event.action === 'Returned')
        .map(event => event.id);
    if (!eventIds.length) return history;

    const assignments = await client.it_asset_assignments.findMany({
        where: { OR: [{ assignment_event_id: { in: eventIds } }, { return_event_id: { in: eventIds } }] },
        select: {
            id: true,
            assigned_at: true,
            returned_at: true,
            assignment_event_id: true,
            return_event_id: true,
            assign_note: true,
            return_note: true,
        },
    });
    const recordsByEvent = new Map<string, AssetAssignmentView>();
    for (const assignment of assignments) {
        if (assignment.assignment_event_id) {
            recordsByEvent.set(assignment.assignment_event_id, assetAssignmentView(assignment, false));
        }
        if (assignment.return_event_id) {
            recordsByEvent.set(assignment.return_event_id, assetAssignmentView(assignment, true));
        }
    }
    return history.map(event => ({ ...event, assignment_record: recordsByEvent.get(event.id) }));
}
