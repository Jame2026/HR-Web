import type { Request } from 'express';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { PAYROLL_FIELDS } from './employee-update-policy.js';
import { assertCanEditEmployeeRecords } from './employee-manage-access.js';

const hasValue = (value: unknown) =>
  value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);

export function createBranchOf(row: Record<string, unknown>): string | null {
  const camel = row.branchId ?? null;
  const snake = row.branch_id ?? null;
  if (camel !== null && snake !== null && camel !== snake) throw new ValidationError('branchId and branch_id must name the same branch');
  const branchId = camel ?? snake;
  if (branchId !== null && typeof branchId !== 'string') throw new ValidationError('Invalid branch ID');
  return branchId;
}

export async function assertCanCreateEmployees(req: Request, rows: Record<string, unknown>[]) {
  await assertCanEditEmployeeRecords(req);
  const [employees, payroll] = await Promise.all([getModuleAccess(req, 'employees'), getModuleAccess(req, 'payroll')]);
  rows.forEach((row, index) => {
    const branchId = createBranchOf(row);
    assertRecordAccess(employees, { branchId }, { allowOwn: false });
    const payFields = Object.keys(row).filter((key) => PAYROLL_FIELDS.has(key) && hasValue(row[key]));
    if (payFields.length && !canAccessRecord(payroll, { branchId }, { allowOwn: false })) {
      const rowSuffix = rows.length > 1 ? ` (row ${index + 1})` : '';
      throw new ForbiddenError(`Payroll access is required to set ${payFields.join(', ')}${rowSuffix}`);
    }
  });
}
