import type { Prisma } from '@prisma/client';

/** Employee statuses that mean the person has left or may not work. Same rules as the attendance employee list. */
const EXIT_STATUSES = new Set(['inactive', 'exited', 'terminated', 'resigned', 'suspended', 'deactivate', 'deactivated']);
const EXIT_STATUS_KEYWORDS = ['exit', 'black', 'terminat', 'resign', 'suspend', 'inact'];

/** True when the employee's own status marks them as exited, terminated, resigned, suspended or inactive. */
export function hasExitStatus(status: string | null | undefined): boolean {
  const value = (status || '').toLowerCase().trim();
  return EXIT_STATUSES.has(value) || EXIT_STATUS_KEYWORDS.some((keyword) => value.includes(keyword));
}

/** Ids of the given employees who have a staff exit that is not cancelled. */
export async function findExitedEmployeeIds(db: Prisma.TransactionClient, employeeIds: string[]): Promise<Set<string>> {
  if (!employeeIds.length) return new Set();
  const exits = await db.employee_exits.findMany({
    where: { employee_id: { in: employeeIds } },
    select: { employee_id: true, status: true },
  });
  return new Set(exits
    .filter((row) => (row.status || '').toLowerCase().trim() !== 'cancelled')
    .map((row) => row.employee_id)
    .filter((id): id is string => Boolean(id)));
}

export async function closeOpenExits(db: Prisma.TransactionClient, employeeId: string): Promise<number> {
  const { count } = await db.employee_exits.updateMany({
    where: { employee_id: employeeId, NOT: { status: { equals: 'cancelled', mode: 'insensitive' } } },
    data: { status: 'cancelled' },
  });
  return count;
}

/** Keeps only employees still working: no exit status and no staff exit in progress or done. */
export async function filterActiveEmployees<T extends { id: string; status?: string | null }>(
  db: Prisma.TransactionClient, employees: T[],
): Promise<T[]> {
  const exited = await findExitedEmployeeIds(db, employees.map((employee) => employee.id));
  return employees.filter((employee) => !hasExitStatus(employee.status) && !exited.has(employee.id));
}
