import { beforeEach, expect, jest, test } from '@jest/globals';

const tx = {
  employees: { findFirst: jest.fn(async () => ({ id: 'employee-1' })) },
  system_settings: {
    findUnique: jest.fn(),
    update: jest.fn(async () => ({})),
  },
  schedule_templates: { findFirst: jest.fn() },
  schedule_template_assignments: {
    deleteMany: jest.fn(async () => ({})),
    create: jest.fn(async () => ({})),
  },
};
const prisma = { $transaction: jest.fn(async (callback) => callback(tx)) };
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const { ScheduleTemplateService } = await import('../services/schedule-template.service.js');
const service = new ScheduleTemplateService();
beforeEach(() => jest.clearAllMocks());

test('assigning a configured template moves the employee within the setting', async () => {
  tx.system_settings.findUnique.mockResolvedValue({ value: JSON.stringify([
    { id: 'old', assigned_employee_ids: ['employee-1'] },
    { id: 'new', assigned_employee_ids: [] },
  ]) });
  await service.setEmployeeTemplate('employee-1', 'new');
  const saved = JSON.parse(tx.system_settings.update.mock.calls[0][0].data.value);
  expect(saved.map((template) => template.assigned_employee_ids)).toEqual([[], ['employee-1']]);
  expect(tx.schedule_template_assignments.deleteMany).toHaveBeenCalledTimes(1);
  expect(tx.schedule_template_assignments.create).not.toHaveBeenCalled();
});

test('malformed settings fall back to an active legacy template', async () => {
  const templateId = '123e4567-e89b-42d3-a456-426614174000';
  tx.system_settings.findUnique.mockResolvedValue({ value: '{invalid' });
  tx.schedule_templates.findFirst.mockResolvedValue({ id: templateId });
  await service.setEmployeeTemplate('employee-1', templateId);
  expect(tx.system_settings.update).not.toHaveBeenCalled();
  expect(tx.schedule_template_assignments.create).toHaveBeenCalledWith({ data: { template_id: templateId, employee_id: 'employee-1' } });
});
