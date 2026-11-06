import { Prisma } from '@prisma/client';

/** Never writable through the employee update endpoint. */
const PROTECTED = new Set(['id', 'created_at', 'deleted_at', 'deleted_by', 'candidate_id', 'candidate_code']);

/** Pay data: writing it also needs 'payroll' access to the employee. */
export const PAYROLL_FIELDS = new Set([
  'basic_salary', 'contract_rate', 'contract_rate_currency', 'contract_rate_frequency',
  'contract_rate_after', 'contract_rate_after_currency', 'contract_rate_after_frequency',
  'tax_method', 'tax_salary', 'tax_salary_currency', 'tax_salary_frequency', 'allowance', 'fringe_benefit',
  'payroll_structure', 'apply_day_in_month', 'apply_working_hours_per_day', 'rate_items', 'payroll_attachments',
  'nssf_monthly_wage', 'nssf_monthly_wage_type',
]);

/** Personal details an employee may change on their own record without the 'employees' module. */
export const SELF_FIELDS = new Set([
  'avatar_url', 'phone', 'home_phone', 'office_phone', 'current_address', 'permanent_address', 'permanent_city',
  'permanent_province', 'permanent_postal_code', 'permanent_country', 'same_as_present_address',
  'emergency_contacts', 'emergency_contact_name', 'emergency_phone_number', 'family_members', 'marital_status',
  'blood_group', 'religion', 'languages', 'skills', 'education', 'education_history', 'training_history',
  'telegram_username',
  'employment_history', 'achievement_history', 'personal_attachments',
]);

type FieldMeta = { type: string; isList: boolean; isRequired: boolean; native?: string };

const FIELDS: Map<string, FieldMeta> = new Map(
  Prisma.dmmf.datamodel.models.find((model) => model.name === 'employees')!.fields
    .filter((field) => field.kind === 'scalar' && !PROTECTED.has(field.name))
    .map((field) => [field.name, { type: field.type, isList: field.isList, isRequired: field.isRequired, native: (field as { nativeType?: [string, unknown] }).nativeType?.[0] }]),
);

const MAX_TEXT = 20_000;
const MAX_JSON_BYTES = 500_000;

function convert(name: string, meta: FieldMeta, value: unknown): unknown {
  if (value === null || value === undefined || value === '') {
    if (meta.isRequired) throw new Error(`${name} is required`);
    // Empty strings from forms clear optional columns, as the old Supabase updates did.
    return meta.isList ? [] : null;
  }
  if (meta.isList) {
    if (!Array.isArray(value) || value.length > 500 || value.some((item) => typeof item !== 'string' || item.length > 500)) throw new Error(`${name} must be a list of strings`);
    return value;
  }
  switch (meta.type) {
    case 'String':
      if (typeof value !== 'string' && typeof value !== 'number') throw new Error(`${name} must be text`);
      if (String(value).length > MAX_TEXT) throw new Error(`${name} is too long`);
      return String(value);
    case 'Int': {
      const number = typeof value === 'string' ? Number(value) : value;
      if (typeof number !== 'number' || !Number.isInteger(number) || Math.abs(number) > 2_147_483_647) throw new Error(`${name} must be a whole number`);
      return number;
    }
    case 'Decimal': {
      const number = typeof value === 'string' ? Number(value) : value;
      if (typeof number !== 'number' || !Number.isFinite(number) || Math.abs(number) >= 1e12) throw new Error(`${name} must be a number`);
      return number;
    }
    case 'Boolean':
      if (typeof value !== 'boolean') throw new Error(`${name} must be true or false`);
      return value;
    case 'DateTime': {
      if (typeof value !== 'string') throw new Error(`${name} must be a date`);
      const iso = meta.native === 'Date' ? `${value.slice(0, 10)}T00:00:00.000Z` : value;
      const date = new Date(iso);
      if (Number.isNaN(date.getTime()) || (meta.native === 'Date' && !/^\d{4}-\d{2}-\d{2}/.test(value))) throw new Error(`${name} must be a valid date`);
      return date;
    }
    case 'Json':
      if (Buffer.byteLength(JSON.stringify(value)) > MAX_JSON_BYTES) throw new Error(`${name} is too large`);
      return value;
    default:
      throw new Error(`${name} cannot be updated`);
  }
}

/** Validates a partial employee update against the Prisma model; unknown and protected keys are rejected. */
export function parseEmployeePatch(body: unknown): { data: Record<string, unknown>; errors: string[] } {
  const errors: string[] = [];
  const data: Record<string, unknown> = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { data, errors: ['Body must be an object'] };
  const entries = Object.entries(body);
  if (!entries.length) errors.push('No fields to update');
  if (entries.length > 200) errors.push('Too many fields');
  for (const [name, value] of entries) {
    const meta = FIELDS.get(name);
    if (!meta) { errors.push(`${name} cannot be updated`); continue; }
    try { data[name] = convert(name, meta, value); } catch (error) { errors.push((error as Error).message); }
  }
  return { data, errors };
}

export function classifyFields(keys: string[]) {
  return {
    payroll: keys.some((key) => PAYROLL_FIELDS.has(key)),
    selfOnly: keys.every((key) => SELF_FIELDS.has(key)),
  };
}
