import { prisma } from '../config/database.js';
import type { EmployeeFieldInfoUpdate, EmployeeSettingsInput } from '../validators/employee-settings.validator.js';

export class EmployeeSettingsService {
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
