import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';

type Actor = { name: string; role: string };

export class EmployeeRateItemService {
  list() {
    return prisma.employee_rate_items.findMany({ orderBy: [{ display_order: 'asc' }, { name: 'asc' }] });
  }

  create(input: Prisma.employee_rate_itemsUncheckedCreateInput, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      const item = await tx.employee_rate_items.create({ data: input });
      await tx.audit_logs.create({ data: { module: 'employees', action: 'created', entity_type: 'employee_rate_item', entity_id: item.id, actor_name: actor.name, actor_role: actor.role, description: 'Created employee rate item' } });
      return item;
    });
  }

  update(id: string, input: Prisma.employee_rate_itemsUpdateInput, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      if (!await tx.employee_rate_items.findUnique({ where: { id }, select: { id: true } })) throw new NotFoundError('Rate item not found');
      const item = await tx.employee_rate_items.update({ where: { id }, data: { ...input, updated_at: new Date() } });
      await tx.audit_logs.create({ data: { module: 'employees', action: 'updated', entity_type: 'employee_rate_item', entity_id: id, actor_name: actor.name, actor_role: actor.role, description: 'Updated employee rate item' } });
      return item;
    });
  }

  remove(id: string, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      const deleted = await tx.employee_rate_items.deleteMany({ where: { id } });
      if (!deleted.count) throw new NotFoundError('Rate item not found');
      await tx.audit_logs.create({ data: { module: 'employees', action: 'deleted', entity_type: 'employee_rate_item', entity_id: id, actor_name: actor.name, actor_role: actor.role, description: 'Deleted employee rate item' } });
    });
  }
}

export const employeeRateItemService = new EmployeeRateItemService();
