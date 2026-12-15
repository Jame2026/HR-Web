import type { Request } from 'express';
import { prisma } from '../config/database.js';

export async function actorDisplayName(req: Request): Promise<string> {
  const employee = req.user?.employeeId
    ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } })
    : null;
  return employee?.display_name?.trim() || employee?.full_name?.trim()
    || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || req.user?.email || req.user!.id;
}
