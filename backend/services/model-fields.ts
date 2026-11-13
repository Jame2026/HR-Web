import { Prisma } from '@prisma/client';

type FieldMeta = { type: string; isList: boolean; isRequired: boolean; hasDefault: boolean; native?: string };

const cache = new Map<string, Map<string, FieldMeta>>();

function fields(model: string): Map<string, FieldMeta> {
  const cached = cache.get(model);
  if (cached) return cached;
  const definition = Prisma.dmmf.datamodel.models.find((entry) => entry.name === model);
  if (!definition) throw new Error(`Unknown model ${model}`);
  const map = new Map<string, FieldMeta>(definition.fields.filter((field) => field.kind === 'scalar').map((field) => [field.name, {
    type: field.type, isList: Boolean(field.isList), isRequired: Boolean(field.isRequired),
    hasDefault: Boolean(field.hasDefaultValue || field.isUpdatedAt),
    native: (field as { nativeType?: [string, unknown] }).nativeType?.[0],
  }]));
  cache.set(model, map);
  return map;
}

export const hasModelField = (model: string, name: string) => fields(model).has(name);

const MAX_TEXT = 20_000;
const MAX_JSON_BYTES = 500_000;

function convertText(name: string, meta: FieldMeta, value: unknown) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error(`${name} must be text`);
  if (String(value).length > MAX_TEXT) throw new Error(`${name} is too long`);
  if (meta.native === 'Uuid' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value))) throw new Error(`${name} must be a UUID`);
  return String(value);
}

function convertNumber(name: string, value: unknown, integer: boolean) {
  const number = typeof value === 'string' ? Number(value) : value;
  if (integer) {
    if (typeof number !== 'number' || !Number.isInteger(number) || Math.abs(number) > 2_147_483_647) throw new Error(`${name} must be a whole number`);
  } else if (typeof number !== 'number' || !Number.isFinite(number) || Math.abs(number) >= 1e12) {
    throw new Error(`${name} must be a number`);
  }
  return number;
}

function convertDate(name: string, meta: FieldMeta, value: unknown) {
  if (typeof value !== 'string') throw new Error(`${name} must be a date`);
  const dateOnly = meta.native === 'Date';
  if (dateOnly && !/^\d{4}-\d{2}-\d{2}/.test(value)) throw new Error(`${name} must be a valid date`);
  const date = new Date(dateOnly ? `${value.slice(0, 10)}T00:00:00.000Z` : value);
  if (Number.isNaN(date.getTime())) throw new Error(`${name} must be a valid date`);
  return date;
}

function convert(name: string, meta: FieldMeta, value: unknown): unknown {
  if (value === null || value === undefined || value === '') {
    if (meta.isRequired && !meta.isList) throw new Error(`${name} is required`);
    return meta.isList ? [] : null;
  }
  if (meta.isList) {
    if (!Array.isArray(value) || value.length > 500 || value.some((item) => typeof item !== 'string' || item.length > 500)) throw new Error(`${name} must be a list of strings`);
    return value;
  }
  switch (meta.type) {
    case 'String': return convertText(name, meta, value);
    case 'Int': case 'BigInt': return convertNumber(name, value, true);
    case 'Decimal': case 'Float': return convertNumber(name, value, false);
    case 'Boolean':
      if (typeof value !== 'boolean') throw new Error(`${name} must be true or false`);
      return value;
    case 'DateTime': return convertDate(name, meta, value);
    case 'Json':
      if (Buffer.byteLength(JSON.stringify(value)) > MAX_JSON_BYTES) throw new Error(`${name} is too large`);
      return value;
    default:
      throw new Error(`${name} cannot be written`);
  }
}

function requiredFieldErrors(meta: Map<string, FieldMeta>, data: Record<string, unknown>, blocked: ReadonlySet<string>) {
  const errors: string[] = [];
  for (const [name, field] of meta) {
    if (field.isRequired && !field.hasDefault && !field.isList && !blocked.has(name) && data[name] === undefined) errors.push(`${name} is required`);
  }
  return errors;
}

/**
 * Validates request data against a Prisma model's scalar columns. Unknown and protected keys are rejected;
 * on create, required columns without a default must be present.
 */
export function parseModelData(model: string, body: unknown, options: { mode: 'create' | 'update'; protected: Iterable<string> }) {
  const errors: string[] = [];
  const data: Record<string, unknown> = {};
  const blocked = new Set(options.protected);
  const meta = fields(model);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { data, errors: ['Body must be an object'] };
  const entries = Object.entries(body);
  if (options.mode === 'update' && !entries.length) errors.push('No fields to update');
  if (entries.length > 200) errors.push('Too many fields');
  for (const [name, value] of entries) {
    const field = meta.get(name);
    if (!field || blocked.has(name)) { errors.push(`${name} cannot be written`); continue; }
    try { data[name] = convert(name, field, value); } catch (error) { errors.push((error as Error).message); }
  }
  if (options.mode === 'create') errors.push(...requiredFieldErrors(meta, data, blocked));
  return { data, errors };
}

/** Serializes date-only and time columns the way Supabase returned them. */
export function serializeModelRow(model: string, row: Record<string, unknown>): Record<string, unknown> {
  const meta = fields(model);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const field = meta.get(key);
    if (value instanceof Date && field?.native === 'Date') out[key] = value.toISOString().slice(0, 10);
    else if (value instanceof Date && (field?.native === 'Time' || field?.native === 'Timetz')) out[key] = value.toISOString().slice(11, 19);
    else if (value instanceof Prisma.Decimal) out[key] = Number(value);
    else out[key] = value;
  }
  return out;
}
