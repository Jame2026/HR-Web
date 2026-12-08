import type { it_asset_assignments } from '@prisma/client';

type AssignmentSummary = Pick<
    it_asset_assignments,
    'id' | 'assigned_at' | 'returned_at' | 'assign_note' | 'return_note'
>;

export interface AssetAssignmentView {
    assignment_id: string;
    assigned_at: string | null;
    effective_date: string | null;
    assign_note?: string | null;
    return_note?: string | null;
}

/**
 * Stable API representation shared by record details and asset history.
 */
export function assetAssignmentView(assignment: AssignmentSummary, returning: boolean): AssetAssignmentView {
    const effectiveDate = returning ? assignment.returned_at : assignment.assigned_at;
    return {
        assignment_id: assignment.id,
        assigned_at: assignment.assigned_at?.toISOString() ?? null,
        effective_date: effectiveDate?.toISOString().slice(0, 10) ?? null,
        assign_note: assignment.assign_note,
        ...(returning ? { return_note: assignment.return_note } : {}),
    };
}
