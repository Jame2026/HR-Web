import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';
import type { EmployeeFieldInfoUpdate, EmployeeSettingsInput } from '../validators/employee-settings.validator.js';

export class EmployeeSettingsService {
  getFieldSettings() {
    return prisma.employee_field_settings.findMany({ orderBy: [{ display_order: 'asc' }, { field_key: 'asc' }] });
  }

  updateFieldSetting(id: string, input: { is_required?: boolean; is_enabled?: boolean }, actorName: string, actorRole: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.employee_field_settings.findUnique({ where: { id }, select: { id: true, field_key: true } });
      if (!existing) throw new NotFoundError('Employee field setting not found');
      const row = await tx.employee_field_settings.update({ where: { id: existing.id }, data: { ...input, updated_at: new Date() } });
      await tx.audit_logs.create({ data: {
        module: 'employees', action: 'updated', entity_type: 'employee_field_setting', entity_id: existing.id,
        actor_name: actorName, actor_role: actorRole, description: `Updated employee field setting ${existing.field_key}`,
      } });
      return row;
    });
  }

  get() {
    return prisma.employee_settings.findUnique({ where: { id: 'default' } });
  }

  update(input: EmployeeSettingsInput, actorName: string, actorRole: string) {
    const { id: _id, ...settings } = input;
    return prisma.$transaction(async (tx) => {
      const saved = await tx.employee_settings.upsert({
        where: { id: 'default' },
        create: { id: 'default', ...settings },
        update: { ...settings, updated_at: new Date() },
      });
      await tx.audit_logs.create({
        data: {
          module: 'employees',
          action: 'updated',
          entity_type: 'employee_settings',
          actor_name: actorName,
          actor_role: actorRole,
          description: 'Updated general employee settings',
        },
      });
      return saved;
    });
  }

  updateFieldInfo(input: EmployeeFieldInfoUpdate, actorName: string, actorRole: string) {
    return prisma.$transaction(async (tx) => {
      const saved = await tx.employee_settings.upsert({
        where: { id: 'default' },
        create: { id: 'default', field_info_config: input.field_info_config },
        update: { field_info_config: input.field_info_config, updated_at: new Date() },
      });
      await tx.audit_logs.create({
        data: {
          module: 'employees',
          action: 'updated',
          entity_type: 'employee_settings',
          actor_name: actorName,
          actor_role: actorRole,
          description: 'Updated employee field visibility settings',
        },
      });
      return saved;
    });
  }
}

export const employeeSettingsService = new EmployeeSettingsService();
