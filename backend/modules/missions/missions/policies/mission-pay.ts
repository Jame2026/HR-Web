import type { Request } from 'express';
import { getModuleAccess, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';

const PAY_FIELDS = ['basic_salary', 'contract_rate', 'contract_rate_currency', 'contract_rate_frequency', 'tax_method'] as const;

type EmployeeLike = { id?: string | null; branch_id?: string | null } & Record<string, unknown>;

export function withoutPay<T extends EmployeeLike | null | undefined>(payroll: ModuleAccess, employee: T): T {
  if (!employee || canAccessRecord(payroll, { employeeId: employee.id ?? null, branchId: employee.branch_id ?? null })) return employee;
  const copy: Record<string, unknown> = { ...employee };
  for (const field of PAY_FIELDS) if (field in copy) copy[field] = null;
  return copy as T;
}

export async function redactEmployeePay<T extends { employees?: EmployeeLike | null; team_employees?: EmployeeLike[] }>(req: Request, rows: T[]): Promise<T[]> {
  const payroll = await getModuleAccess(req, 'payroll');
  return rows.map((row) => ({
    ...row,
    ...(row.employees ? { employees: withoutPay(payroll, row.employees) } : {}),
    ...(Array.isArray(row.team_employees) ? { team_employees: row.team_employees.map((employee) => withoutPay(payroll, employee)) } : {}),
  }));
}

export async function redactOneEmployeePay<T extends { employees?: EmployeeLike | null; team_employees?: EmployeeLike[] }>(req: Request, row: T): Promise<T> {
  const [redacted] = await redactEmployeePay(req, [row]);
  return redacted;
}
