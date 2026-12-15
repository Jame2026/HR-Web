import { PAYROLL_FIELDS } from '../../employees/policies/employee-update-policy.js';

export const PRIVATE_SNAPSHOT_FIELDS = new Set([
  ...PAYROLL_FIELDS, 'salary', 'new_salary', 'salary_after', 'salary_type', 'salary_freq', 'salary_currency',
  'salary_after_freq', 'salary_after_currency', 'contract_rate_type',
]);

const PAY_KEY_PATTERN = /salary|wage|allowance|rate|tax|bonus|deduct|nssf|payroll|fringe|currency|freq/i;
const PAY_TEXT_PATTERN = /salary|wage|allowance|bonus|\$|usd|khr|riel/i;
const LEGACY_SNAPSHOT_KEYS = ['previous_values', 'new_values', 'employee_snapshot'];

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export function withoutPayFields(snapshot: unknown, isPayKey: (key: string) => boolean = (key) => PRIVATE_SNAPSHOT_FIELDS.has(key)): unknown {
  if (!isRecord(snapshot)) return snapshot;
  return Object.fromEntries(Object.entries(snapshot).filter(([key]) => !isPayKey(key)));
}

const isLegacyPayKey = (key: string) => PRIVATE_SNAPSHOT_FIELDS.has(key) || PAY_KEY_PATTERN.test(key);

export function withoutLegacyPay<T extends { metadata: unknown; description: string | null }>(row: T): T {
  const metadata = isRecord(row.metadata)
    ? Object.fromEntries(Object.entries(row.metadata).map(([key, value]) => [key, LEGACY_SNAPSHOT_KEYS.includes(key) ? withoutPayFields(value, isLegacyPayKey) : value]))
    : row.metadata;
  const description = row.description && PAY_TEXT_PATTERN.test(row.description) ? null : row.description;
  return { ...row, metadata, description };
}
