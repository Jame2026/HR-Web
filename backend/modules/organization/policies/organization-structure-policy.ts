import { prisma } from '../../../config/database.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';

const MAX_DEPTH = 200;

export async function assertDepartmentParent(parentId: string | null | undefined, id?: string) {
  if (!parentId) return;
  if (parentId === id) throw new ValidationError('A department cannot be its own parent');
  const seen = new Set<string>();
  let current: string | null = parentId;
  while (current) {
    if (current === id || seen.has(current) || seen.size >= MAX_DEPTH) {
      throw new ValidationError('This parent would create a loop in the department tree');
    }
    seen.add(current);
    const row: { parent_department_id: string | null } | null = await prisma.departments.findFirst({
      where: { id: current, deleted_at: null },
      select: { parent_department_id: true },
    });
    if (!row) {
      if (current === parentId) throw new NotFoundError('Parent department not found');
      return;
    }
    current = row.parent_department_id;
  }
}

async function headName(employeeId: string) {
  const employee = await prisma.employees.findFirst({
    where: { id: employeeId, deleted_at: null, status: { notIn: ['exited', 'inactive'] } },
    select: { display_name: true, full_name: true, first_name: true, last_name: true },
  });
  if (!employee) throw new NotFoundError('The selected head is not an active employee');
  return employee.display_name?.trim() || employee.full_name?.trim()
    || `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || null;
}

export async function resolveHead(
  input: { id: string | null | undefined; name: string | null | undefined },
  currentId?: string | null,
): Promise<{ id?: string | null; name?: string | null }> {
  if (input.id) return { id: input.id, name: await headName(input.id) };
  if (input.id === null) return { id: null, name: input.name ?? null };
  if (input.name === undefined) return {};
  return currentId ? { name: await headName(currentId) } : { name: input.name };
}
