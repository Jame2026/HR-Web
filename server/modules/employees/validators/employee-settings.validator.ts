import { z } from 'zod';

export const employeeSettingsSchema = z.object({
  id: z.literal('default').optional(),
  is_show_salary_type: z.enum(['show', 'hide']),
  employee_restrict_age: z.number().int().min(0).max(150),
  alert_passport_days: z.number().int().min(0).max(3650),
  alert_driver_license_days: z.number().int().min(0).max(3650),
  alert_visa_days: z.number().int().min(0).max(3650),
  alert_work_permit_days: z.number().int().min(0).max(3650),
  alert_national_id_days: z.number().int().min(0).max(3650),
  alert_joining_days: z.number().int().min(0).max(3650),
  alert_joining_recurring: z.boolean(),
  alert_birthday_days: z.number().int().min(0).max(3650),
  alert_birthday_send_message: z.boolean(),
  auto_employee_code_enabled: z.boolean(),
  auto_employee_code_prefix: z.string().max(32),
  auto_employee_code_middle: z.string().max(32),
  auto_employee_code_sequence: z.number().int().min(0).max(999999999),
  field_info_config: z.record(z.string().min(1).max(100), z.boolean()).optional(),
}).strict();

export type EmployeeSettingsInput = z.infer<typeof employeeSettingsSchema>;

export const employeeFieldInfoUpdateSchema = z.object({
  field_info_config: z.record(z.string().min(1).max(100), z.boolean()).refine((config) => Object.keys(config).length <= 100),
}).strict();

export type EmployeeFieldInfoUpdate = z.infer<typeof employeeFieldInfoUpdateSchema>;
