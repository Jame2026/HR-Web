import { prisma } from '../../../../config/database.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ForbiddenError, NotFoundError } from '../../../../utils/http-error.js';
import { canAccessAssetInOrg } from './asset-org-scope.js';
import type { getAssetAccess } from './it-asset-access.js';
import { resolveAssetRecord } from './asset-record-state.js';

interface AssignmentFilters {
    status?: 'assigned' | 'returned';
    branchId?: string;
    employee_id?: string;
    asset_id?: string;
}

/**
 * Rejects management reads outside module or business-unit access before parsing a record ID.
 */
export function assertAssignmentReadAccess(
    access: Awaited<ReturnType<typeof getAssetAccess>>,
    branchId?: string
) {
    if (access.employeeOnly || !access.hasModule) throw new ForbiddenError();
    if (branchId && !canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
}

/**
 * Lists handover cycles within the caller's business-unit and organization permissions.
 * Resolves corrections independently for assignment and return records.
 */
export async function getAuthorizedAssignments(
    access: Awaited<ReturnType<typeof getAssetAccess>>,
    query: AssignmentFilters,
    id?: string
) {
    assertAssignmentReadAccess(access, query.branchId);
    const branchId = query.branchId ?? (!access.global ? access.branchId : undefined);
    if (!access.global && !branchId) throw new ForbiddenError();
    const cycles = await prisma.it_asset_assignments.findMany({
        where: {
            ...(id ? { id } : {}),
            ...(query.employee_id ? { employee_id: query.employee_id } : {}),
            ...(query.asset_id ? { asset_id: query.asset_id } : {}),
            ...(query.status === 'assigned'
                ? { returned_at: null, assignment_deleted: false }
                : query.status === 'returned'
                ? { returned_at: { not: null }, return_deleted: false }
                : {}),
            ...(branchId
                ? {
                      OR: [
                          { assignment_event: { branch_id: branchId } },
                          { return_event: { branch_id: branchId } },
                      ],
                  }
                : {}),
        },
        include: {
            assignment_event: true,
            return_event: true,
            asset: {
                select: {
                    employee_id: true,
                    employees: {
                        select: {
                            id: true,
                            department: true,
                            division: true,
                            reports_to: true,
                            head_of_department_id: true,
                        },
                    },
                },
            },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
    const data = [];
    for (const cycle of cycles) {
        const visible = (event: typeof cycle.assignment_event) =>
            !!event &&
            canAccessRecord(access, { branchId: event.branch_id }, { allowOwn: false }) &&
            canAccessAssetInOrg(access.orgScope, cycle.asset, cycle.asset.employees);
        const assignment =
            visible(cycle.assignment_event) && !cycle.assignment_deleted
                ? await resolveAssetRecord(prisma, cycle.assignment_event!)
                : null;
        const returned =
            visible(cycle.return_event) && !cycle.return_deleted
                ? await resolveAssetRecord(prisma, cycle.return_event!)
                : null;
        if (!assignment && !returned) continue;
        data.push({
            id: cycle.id,
            asset_id: cycle.asset_id,
            employee_id: cycle.employee_id,
            assigned_at: cycle.assigned_at,
            returned_at: cycle.returned_at,
            assignment: assignment && !assignment.deleted ? assignment : null,
            return: returned && !returned.deleted ? returned : null,
        });
    }
    if (id && !data.length) throw new NotFoundError('Assignment not found');
    return id ? data[0] : data;
}
