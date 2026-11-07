import { prisma } from '../../../config/database.js';

type Operation = 'findMany' | 'findFirst' | 'create' | 'update' | 'updateMany';
const delegate = (model: string) => (prisma as unknown as Record<string, Record<Operation, (args: any) => Promise<any>>>)[model];

/** Persistence boundary for attendance route operations not covered by the core AttendanceController. */
export class AttendanceOperationsService {
  findMany(model: string, args: unknown) { return delegate(model).findMany(args); }
  findFirst(model: string, args: unknown) { return delegate(model).findFirst(args); }
  create(model: string, args: unknown) { return delegate(model).create(args); }
  update(model: string, args: unknown) { return delegate(model).update(args); }
  updateMany(model: string, args: unknown) { return delegate(model).updateMany(args); }
  async auditOvertime(data: Record<string, unknown>) {
    try { await prisma.audit_logs.create({ data: data as never }); } catch { /* Auditing must not fail an overtime mutation. */ }
  }
}

export const attendanceOperationsService = new AttendanceOperationsService();
