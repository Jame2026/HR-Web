import { prisma } from '../../../../config/database.js';
import { NotFoundError } from '../../../../utils/http-error.js';

export class ToolsService {
  private id(value: string) { try { return BigInt(value); } catch { throw new NotFoundError('Tool record not found'); } }

  async getBranchData(branchId: string) {
    const [tools, employees] = await Promise.all([
      prisma.tools.findMany({
        where: { OR: [{ branch_id: null }, { branch_id: branchId }] },
        orderBy: { id: 'asc' },
      }),
      prisma.employees.findMany({
        where: { branch_id: branchId, deleted_at: null },
        select: { id: true, first_name: true, last_name: true, department: true, role: true, avatar_url: true, branch_id: true },
        orderBy: { first_name: 'asc' },
      }),
    ]);
    const toolIds = tools.map((tool) => tool.id);
    const [assignments, usages] = toolIds.length && employees.length
      ? await Promise.all([
          prisma.tool_assignments.findMany({
            where: { tool_id: { in: toolIds }, revoked_at: null, employees: { branch_id: branchId } },
            include: { employees: { select: { id: true, first_name: true, last_name: true, department: true, role: true, avatar_url: true, branch_id: true } } },
          }),
          prisma.tool_usages.findMany({
            where: { tool_id: { in: toolIds }, employees: { branch_id: branchId } },
            include: { employees: { select: { id: true, first_name: true, last_name: true, department: true, role: true, avatar_url: true, branch_id: true } } },
            orderBy: { created_at: 'desc' },
            take: 100,
          }),
        ])
      : [[], []];

    return {
      tools: tools.map((row) => ({ ...row, id: Number(row.id) })),
      employees,
      assignments: assignments.map((row) => ({ ...row, id: Number(row.id), tool_id: Number(row.tool_id) })),
      usages: usages.map((row) => ({ ...row, id: Number(row.id), tool_id: Number(row.tool_id) })),
    };
  }

  async toolBranch(id: string) {
    const tool = await prisma.tools.findUnique({ where: { id: this.id(id) }, select: { branch_id: true } });
    if (!tool) throw new NotFoundError('Tool not found');
    return tool.branch_id;
  }

  async assignmentBranch(id: string) {
    const row = await prisma.tool_assignments.findUnique({ where: { id: this.id(id) }, select: { tools: { select: { branch_id: true } } } });
    if (!row) throw new NotFoundError('Tool assignment not found');
    return row.tools.branch_id;
  }

  async grant(toolId: string, employeeIds: string[]) {
    const id = this.id(toolId);
    const current = await prisma.tool_assignments.findMany({ where: { tool_id: id, employee_id: { in: employeeIds }, revoked_at: null }, select: { employee_id: true } });
    const assigned = new Set(current.map((row) => row.employee_id));
    const data = employeeIds.filter((employeeId) => !assigned.has(employeeId)).map((employee_id) => ({ tool_id: id, employee_id }));
    if (data.length) await prisma.tool_assignments.createMany({ data });
    return { count: data.length };
  }

  async revoke(assignmentId: string) {
    const id = this.id(assignmentId);
    await prisma.tool_assignments.update({ where: { id }, data: { revoked_at: new Date() } });
    return { id: id.toString() };
  }

  async setStatus(toolId: string, status: string) {
    const id = this.id(toolId);
    const row = await prisma.tools.update({ where: { id }, data: { status }, select: { id: true, status: true } });
    return { id: row.id.toString(), status: row.status };
  }
}

export const toolsService = new ToolsService();
