import type { Request } from 'express';
import { prisma } from '../config/database.js';

const delegate = (model: string) => (prisma as unknown as Record<string, any>)[model];

export class RecordRouterService {
  findFirst(model: string, args: unknown) { return delegate(model).findFirst(args); }
  findMany(model: string, args: unknown) { return delegate(model).findMany(args); }
  create(model: string, args: unknown) { return delegate(model).create(args); }
  update(model: string, args: unknown) { return delegate(model).update(args); }
  delete(model: string, args: unknown) { return delegate(model).delete(args); }

  async audit(req: Request, module: string, model: string, action: string, id: string, branchId: string | null) {
    try {
      await prisma.audit_logs.create({ data: {
        module, action, entity_type: model, entity_id: id, branch_id: branchId,
        actor_name: req.user?.email || req.user?.id || 'Unknown', actor_role: req.user?.role || 'Staff',
        description: `${action} ${model} ${id}`,
      } });
    } catch { /* Auditing must not fail the record mutation. */ }
  }
}

export const recordRouterService = new RecordRouterService();
