import { Prisma, time_requests } from '@prisma/client';
import { prisma } from '../config/database.js';
import type { TransactionClient } from './base.repository.js';

export const timeRequestInclude = {
  employees_time_requests_employee_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true, department: true, division: true, role: true, position: true, site: true, employment_type: true, branch_id: true, reports_to: true } },
  employees_time_requests_approver_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
  branches: { select: { id: true, name: true } },
  work_locations: { select: { id: true, name: true } },
} as const;

export class TimeRequestRepository {
  private client(tx?: TransactionClient) { return tx || prisma; }

  findMany(where: Prisma.time_requestsWhereInput) {
    return prisma.time_requests.findMany({ where, include: timeRequestInclude, orderBy: { created_at: 'desc' } });
  }

  findActive(id: string, tx?: TransactionClient) {
    return this.client(tx).time_requests.findFirst({ where: { id, deleted_at: null }, include: timeRequestInclude });
  }

  create(data: Prisma.time_requestsCreateInput) {
    return prisma.time_requests.create({ data, include: timeRequestInclude });
  }

  update(id: string, data: Prisma.time_requestsUpdateInput, tx?: TransactionClient) {
    return this.client(tx).time_requests.update({ where: { id }, data, include: timeRequestInclude });
  }
}

export const timeRequestRepository = new TimeRequestRepository();
