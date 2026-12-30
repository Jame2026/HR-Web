import { prisma } from '../../../../config/database.js';

/** The user accounts of an employee, matched by id or email on the role assignments. */
export async function resolveUserIdsForEmployee(employeeId: string): Promise<string[]> {
  const employee = await prisma.employees.findFirst({
    where: { id: employeeId, deleted_at: null },
    select: { id: true, email: true },
  });
  if (!employee) return [];
  const rows = await prisma.user_role_assignments.findMany({
    where: {
      deleted_at: null,
      OR: [
        { user_id: employee.id },
        ...(employee.email ? [{ email: { equals: employee.email, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { user_id: true },
  });
  return rows.map((row) => row.user_id).filter((id): id is string => Boolean(id));
}
