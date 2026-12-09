import { prisma } from '../../config/database.js';

export interface LeaveTypeInfo {
  id: string;
  /** The stored `leave_types.code`; this is what a row may hold as `leave_type`. */
  code: string;
  name: string;
  color: string;
  isUnpaid: boolean;
  periodType: string;
  shortCode: string;
}

export interface LeaveTypeCatalog {
  resolve(value: string | null | undefined): LeaveTypeInfo | null;
  all(): LeaveTypeInfo[];
  colorFor(value: string | null | undefined): string;
}
export const DEFAULT_LEAVE_COLOR = '#3B82F6';
const SEED_COLORS: Record<string, string> = {
  AL: '#10B981',
  SL: '#F43F5E',
  UL: '#64748B',
  CL: '#14B8A6',
  ML: '#EC4899',
  SP: '#F59E0B',
};

const HEX = /^#[0-9a-fA-F]{6}$/;
export function normalizeColor(value: unknown): string {
  return typeof value === 'string' && HEX.test(value.trim()) ? value.trim().toUpperCase() : DEFAULT_LEAVE_COLOR;
}

export function leaveTypeSlug(value: string): string {
  const code = (value || '').trim().toUpperCase();
  const byCode: Record<string, string> = {
    AL: 'annual', SL: 'sick', UL: 'unpaid', UP: 'unpaid', CL: 'compensatory',
    ML: 'maternity', SP: 'special', PL: 'paternity', BL: 'bereavement', STL: 'study',
  };
  if (byCode[code]) return byCode[code];
  const lower = (value || '').toLowerCase().trim();
  if (lower.includes('annual')) return 'annual';
  if (lower.includes('sick')) return 'sick';
  if (lower.includes('unpaid')) return 'unpaid';
  if (lower.includes('compensat')) return 'compensatory';
  if (lower.includes('maternity')) return 'maternity';
  if (lower.includes('paternity')) return 'paternity';
  if (lower.includes('bereavement')) return 'bereavement';
  if (lower.includes('special')) return 'special';
  if (lower.includes('study')) return 'study';
  return lower;
}

const KHMER_CHAR = /[\u1780-\u17FF\u19E0-\u19FF]/;

/**
 * Drops "(…)" groups that only carry the Khmer name, e.g. `Annual Leave (ការឈប់សម្រាកប្រចាំឆ្នាំ)`.
 * Walked by hand instead of with a regex: the optional leading whitespace plus the
 * group quantifiers backtrack super-linearly on long labels, and this is one pass.
 */
function stripKhmerParentheticals(value: string): string {
  let result = '';
  let index = 0;
  while (index < value.length) {
    const open = value.indexOf('(', index);
    const close = open === -1 ? -1 : value.indexOf(')', open + 1);
    if (open === -1 || close === -1) {
      result += value.slice(index);
      break;
    }
    const before = value.slice(index, open);
    const group = value.slice(open, close + 1);
    result += KHMER_CHAR.test(group) ? before.trimEnd() : before + group;
    index = close + 1;
  }
  return result;
}

export function bareTypeName(value: string): string {
  return stripKhmerParentheticals(value || '')
    .trim()
    .toLowerCase();
}

function buildIndex(rows: LeaveTypeInfo[]): Map<string, LeaveTypeInfo> {
  const index = new Map<string, LeaveTypeInfo>();
  for (const row of rows) {

    for (const key of [
      row.id.toLowerCase(),
      row.code.toLowerCase(),
      row.shortCode.toLowerCase(),
      leaveTypeSlug(row.shortCode),
      leaveTypeSlug(row.code),
      leaveTypeSlug(row.name),
      bareTypeName(row.name),
      row.name.toLowerCase().trim(),
    ]) {
      if (key && !index.has(key)) index.set(key, row);
    }
  }
  return index;
}

function toCatalog(rows: LeaveTypeInfo[]): LeaveTypeCatalog {
  const index = buildIndex(rows);
  const resolve = (value: string | null | undefined): LeaveTypeInfo | null => {
    const raw = (value ?? '').trim();
    if (!raw) return null;
    return index.get(raw.toLowerCase())
      || index.get(leaveTypeSlug(raw))
      || index.get(bareTypeName(raw))
      || null;
  };
  return {
    resolve,
    all: () => rows,
    colorFor: (value) => resolve(value)?.color ?? DEFAULT_LEAVE_COLOR,
  };
}

let cached: { catalog: LeaveTypeCatalog; at: number } | null = null;
const TTL_MS = 60_000;

export async function loadLeaveTypeCatalog(force = false): Promise<LeaveTypeCatalog> {
  if (!force && cached && Date.now() - cached.at < TTL_MS) return cached.catalog;

  const rows = await prisma.leave_types.findMany({
    select: { id: true, code: true, name: true, is_unpaid: true, period_type: true },
    orderBy: { created_at: 'asc' },
  });

  let colors = new Map<string, string>();
  let shortCodes = new Map<string, string>();
  try {
    const extra = await prisma.$queryRaw<Array<{ id: string; color: string | null; short_code: string | null }>>`
      SELECT id::text AS id, color, short_code FROM public.leave_types`;
    colors = new Map(extra.map((row) => [row.id, row.color ?? '']));
    shortCodes = new Map(extra.map((row) => [row.id, row.short_code ?? '']));
  } catch {
  }

  const catalog = toCatalog(rows.map((row) => {
    const configured = colors.get(row.id);
    const shortCode = shortCodes.get(row.id)?.trim() || row.code;
    return {
      id: row.id,
      // `code` stays the stored value so a request that recorded the code still resolves;
      // `shortCode` is only for display.
      code: row.code,
      shortCode,
      name: row.name,
      color: configured && HEX.test(configured) ? configured.toUpperCase() : (SEED_COLORS[shortCode.toUpperCase()] ?? DEFAULT_LEAVE_COLOR),
      isUnpaid: row.is_unpaid,
      periodType: row.period_type,
    };
  }));

  cached = { catalog, at: Date.now() };
  return catalog;
}
export async function leaveTypeOptions(catalog?: LeaveTypeCatalog) {
  const source = catalog ?? (await loadLeaveTypeCatalog());
  return source.all().map((type) => ({
    id: type.id, code: type.shortCode, name: type.name, color: type.color, isUnpaid: type.isUnpaid,
  }));
}

export function resetLeaveTypeCatalog() {
  cached = null;
}
