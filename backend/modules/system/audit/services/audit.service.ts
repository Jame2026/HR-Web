import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';

export class AuditService {
  create(input: Prisma.audit_logsUncheckedCreateInput) {
    return prisma.audit_logs.create({ data: input });
  }

  list(filters: { module?: string; branchId?: string | null; global: boolean; limit: number }) {
    return prisma.audit_logs.findMany({
      where: {
        ...(filters.module ? { module: filters.module } : {}),
        ...(filters.global || !filters.branchId ? {} : { branch_id: filters.branchId }),
      },
      include: { branches: { select: { id: true, name: true } } },
      orderBy: { created_at: 'desc' },
      take: filters.limit,
    });
  }
}

export const auditService = new AuditService();
