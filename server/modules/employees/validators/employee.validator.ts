import { z } from 'zod';

const createEmployeeFields = z.object({
  employeeCode: z.string().min(1, 'Employee code is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address').optional(),
  phone: z.string().optional(),
  role: z.enum(['SUPER_ADMIN', 'BRANCH_ADMIN', 'HR_MANAGER', 'LINE_MANAGER', 'STAFF']).default('STAFF'),
  branchId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  telegramUsername: z.string().trim().max(64).optional().nullable(),
  telegramChatId: z.string().trim().max(64).optional().nullable(),
});

export const CreateEmployeeSchema = z.preprocess((input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const body = input as Record<string, unknown>;
  const rawRole = String(body.role ?? 'STAFF').trim().toUpperCase().replace(/[ -]+/g, '_');
  const validRoles = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'HR_MANAGER', 'LINE_MANAGER', 'STAFF'];
  return {
    employeeCode: body.employeeCode ?? body.employee_code,
    firstName: body.firstName ?? body.first_name,
    lastName: body.lastName ?? body.last_name,
    email: body.email,
    phone: body.phone,
    role: validRoles.includes(rawRole) ? rawRole : 'STAFF',
    branchId: body.branchId ?? body.branch_id,
    departmentId: body.departmentId ?? body.department_id,
    telegramUsername: body.telegramUsername ?? body.telegram_username,
    telegramChatId: body.telegramChatId ?? body.telegram_chat_id,
  };
}, createEmployeeFields);

export type CreateEmployeeDTO = z.infer<typeof CreateEmployeeSchema>;

export const EmployeeQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1).optional(),
  limit: z.coerce.number().int().positive().max(100).default(20).optional(),
  search: z.string().optional(),
  branchId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
});

export type EmployeeQueryDTO = z.infer<typeof EmployeeQuerySchema>;
