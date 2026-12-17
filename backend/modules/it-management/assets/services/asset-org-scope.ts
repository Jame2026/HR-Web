import type { PrismaClient } from '@prisma/client';

export interface AssetOrgScope {
    restricted: boolean;
    employeeId: string | null;
    departments: Set<string>;
    divisions: Set<string>;
    departmentNames: string[];
    divisionNames: string[];
}

export interface ScopedEmployeeLike {
    id?: string | null;
    department?: string | null;
    division?: string | null;
    reports_to?: string | null;
    head_of_department_id?: string | null;
}

export interface ScopedAssetLike {
    department?: string | null;
    division?: string | null;
    employee_id?: string | null;
    employeeId?: string | null;
    employees?: ScopedEmployeeLike | null;
}

/**
 * Creates an unrestricted organization scope while retaining the current employee identity.
 */
export const UNRESTRICTED_ORG_SCOPE = (employeeId: string | null = null): AssetOrgScope => ({
    restricted: false,
    employeeId,
    departments: new Set<string>(),
    divisions: new Set<string>(),
    departmentNames: [],
    divisionNames: [],
});

/**
 * Normalizes organization names for case-insensitive scope comparisons.
 */
export function normalizeOrgName(value: unknown): string {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * Trims an organization value and returns null when it is missing or blank.
 */
export function trimNullableOrg(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
}

/**
 * Identifies chairperson access using the configured category before legacy role-name fallback.
 */
export function isChairpersonRole(category: string, roleName: string): boolean {
    if (category === 'chairperson') return true;
    if (['super_admin', 'admin', 'line_manager', 'employee'].includes(category)) return false;
    return /chair/i.test(roleName);
}

/**
 * Identifies organization-scoped managers using configured categories and legacy role names.
 */
export function isLineManagerOrHeadRole(category: string, roleName: string): boolean {
    if (category === 'line_manager') return true;
    if (['super_admin', 'chairperson', 'employee'].includes(category)) return false;
    return /\b(supervisor|line\s*manager|hod)\b|\bhead\s+of\b/i.test(roleName);
}

/**
 * Keeps the first display spelling for each normalized organization name.
 */
function addUniqueOrg(target: Map<string, string>, value: unknown) {
    const clean = trimNullableOrg(value);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!target.has(key)) target.set(key, clean);
}

/**
 * Resolves department/division visibility for supervisors, heads of division, and heads of department.
 */
export async function resolveEmployeeOrgScope(
    client: Pick<PrismaClient, 'employees' | 'departments' | 'divisions'>,
    employeeId: string | null | undefined,
    roleName: string
): Promise<AssetOrgScope> {
    if (!employeeId) {
        return { ...UNRESTRICTED_ORG_SCOPE(null), restricted: true };
    }
    const [caller, allDepts, headedDivs] = await Promise.all([
        client.employees.findFirst({
            where: { id: employeeId, deleted_at: null },
            select: { id: true, branch_id: true, department: true, division: true },
        }),
        client.departments.findMany({
            where: { deleted_at: null, status: 'active' },
            select: { id: true, name: true, parent_department_id: true, head_of_department_id: true },
        }),
        client.divisions
            ? client.divisions.findMany({
                  where: { deleted_at: null, status: 'active', head_of_division_id: employeeId },
                  select: { id: true, name: true },
              })
            : Promise.resolve([] as Array<{ id: string; name: string }>),
    ]);

    const headedDeptIds = new Set(
        allDepts.filter((dept) => dept.head_of_department_id === employeeId).map((dept) => dept.id)
    );
    let expanded = true;
    while (expanded) {
        expanded = false;
        for (const dept of allDepts) {
            if (
                dept.parent_department_id &&
                headedDeptIds.has(dept.parent_department_id) &&
                !headedDeptIds.has(dept.id)
            ) {
                headedDeptIds.add(dept.id);
                expanded = true;
            }
        }
    }

    const deptMap = new Map<string, string>();
    for (const dept of allDepts) {
        if (headedDeptIds.has(dept.id)) addUniqueOrg(deptMap, dept.name);
    }
    addUniqueOrg(deptMap, caller?.department);

    const divMap = new Map<string, string>();
    for (const div of headedDivs) {
        addUniqueOrg(divMap, div.name);
    }
    if (!headedDivs.length && caller?.division) {
        if (/\bdiv(ision)?\b/i.test(roleName) || (!caller.department && !headedDeptIds.size)) {
            addUniqueOrg(divMap, caller.division);
        }
    }

    return {
        restricted: true,
        employeeId,
        departments: new Set(deptMap.keys()),
        divisions: new Set(divMap.keys()),
        departmentNames: [...deptMap.values()],
        divisionNames: [...divMap.values()],
    };
}

/**
 * Checks whether an employee is visible through the caller’s organization or reporting scope.
 */
export function canAccessEmployeeInOrg(
    scope: AssetOrgScope,
    employee: ScopedEmployeeLike | null | undefined
): boolean {
    if (!scope.restricted) return true;
    if (!employee) return false;
    if (scope.employeeId && employee.id && employee.id === scope.employeeId) return true;
    if (scope.employeeId && employee.reports_to === scope.employeeId) return true;
    if (scope.employeeId && employee.head_of_department_id === scope.employeeId) return true;
    const dept = normalizeOrgName(employee.department);
    const div = normalizeOrgName(employee.division);
    return Boolean((dept && scope.departments.has(dept)) || (div && scope.divisions.has(div)));
}

/**
 * Checks asset visibility using its holder or saved organization fields.
 */
export function canAccessAssetInOrg(
    scope: AssetOrgScope,
    asset: ScopedAssetLike,
    assignedEmployee?: ScopedEmployeeLike | null
): boolean {
    if (!scope.restricted) return true;
    const emp = assignedEmployee ?? asset.employees ?? null;
    const empId = asset.employee_id ?? asset.employeeId ?? null;
    if (scope.employeeId && empId === scope.employeeId) return true;
    if (
        scope.employeeId &&
        emp &&
        (emp.reports_to === scope.employeeId || emp.head_of_department_id === scope.employeeId)
    ) {
        return true;
    }
    const dept = normalizeOrgName(asset.department) || normalizeOrgName(emp?.department);
    const div = normalizeOrgName(asset.division) || normalizeOrgName(emp?.division);
    if ((dept && scope.departments.has(dept)) || (div && scope.divisions.has(div))) return true;
    if (!empId && !emp && !dept && !div) return true;
    return false;
}
