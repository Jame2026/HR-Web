import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { ConflictError, ValidationError } from '../../../utils/http-error.js';
import { employeeDisplayName, resolveReviewerAccounts } from '../repositories/approval-account-lookup.js';
import type { Tx } from '../types/approval-flow.types.js';
import { moduleLabels } from '../policies/approval-policy.js';
import {
  requestAccessTypes as types,
  requestAccessTypeSchema as requestType,
  type AccessChangeInput,
  type RequestAccessType as RequestType,
} from '../validators/approval-flow.validator.js';

type Role = 'viewer' | 'cc';
const notificationSources: Record<RequestType, string> = {
  leave: 'leave', mission: 'system', overtime: 'attendance', time_request: 'attendance',
  asset_purchase: 'system', asset_repair: 'system',
};

const legacy = 'leave_hr_reviewer_ids';
function key(module: RequestType, role: Role) {
  if (role === 'viewer') return module + '_record_viewer_ids';
  return module === 'leave' ? 'leave_record_cc_ids' : module + '_hr_reviewer_ids';
}
const keys = [legacy, ...types.flatMap(module => [key(module, 'viewer'), key(module, 'cc')])];
export function isRequestAccessSetting(name: string) {
  return keys.includes(name);
}

function parseIds(value: string | null, legacyCodes: boolean) {
  if (!value) return [];
  let ids: unknown;
  try { ids = JSON.parse(value); }
  catch { ids = legacyCodes ? value.split(',').map(id => id.trim()) : []; }
  const schema = legacyCodes ? z.string().min(1).max(128) : z.uuid();
  const parsed = z.array(schema).max(100).safeParse(ids);
  return parsed.success ? parsed.data : [];
}

async function readLists(db: Tx, names: string[]) {
  const rows = await db.system_settings.findMany({
    where: { key: { in: names } }, select: { key: true, value: true },
  });
  return new Map(rows.map(row => [row.key, new Set(parseIds(row.value, row.key === legacy))]));
}

export async function canReadRequests(db: Tx, module: string, employeeId?: string | null) {
  const parsed = requestType.safeParse(module);
  if (!employeeId || !parsed.success) return false;
  const lists = await readLists(db, [key(parsed.data, 'viewer'), key(parsed.data, 'cc')]);
  return [...lists.values()].some(ids => ids.has(employeeId));
}

export async function readableRequestModules(db: Tx, employeeId?: string | null) {
  if (!employeeId) return [];
  const lists = await readLists(db, types.flatMap(module => [key(module, 'viewer'), key(module, 'cc')]));
  return types.filter(module => lists.get(key(module, 'viewer'))?.has(employeeId) || lists.get(key(module, 'cc'))?.has(employeeId));
}

const employeeSelect = { id: true, employee_code: true, first_name: true, last_name: true, display_name: true } as const;
export async function listRequestAccess() {
  const lists = await readLists(prisma, keys);
  const ids = [...new Set([...lists.values()].flatMap(list => [...list]))];
  if (!ids.length) return [];
  const employees = await prisma.employees.findMany({
    where: { OR: [{ id: { in: ids.filter(id => z.uuid().safeParse(id).success) } },
      { employee_code: { in: [...(lists.get(legacy) ?? [])] } }] },
    select: employeeSelect,
    take: 500,
  });
  return employees.map(employee => {
    const existing = lists.get(legacy);
    const legacyLeave = Boolean(existing?.has(employee.id) || (employee.employee_code && existing?.has(employee.employee_code)));
    return {
      id: employee.id, name: employeeDisplayName(employee), code: employee.employee_code, legacyLeave,
      viewer: types.filter(module => lists.get(key(module, 'viewer'))?.has(employee.id)),
      cc: types.filter(module => (module === 'leave' && legacyLeave) || lists.get(key(module, 'cc'))?.has(employee.id)),
    };
  });
}

async function saveList(tx: Tx, name: string, ids: Set<string>) {
  const limit = name === 'time_request_hr_reviewer_ids' ? 50 : 100;
  if (ids.size > limit) throw new ConflictError('Employee limit reached for this request type');
  const value = JSON.stringify([...ids]);
  await tx.system_settings.upsert({
    where: { key: name }, create: { key: name, value, type: 'json' }, update: { value, updated_at: new Date() },
  });
}

function hasLegacyLeaveAccess(previous: Set<string> | undefined, employeeId: string, code: string | null) {
  return previous?.has(employeeId) || (code && previous?.has(code));
}

async function updateLists(tx: Tx, input: AccessChangeInput, code: string | null) {
  const { employeeId, role, enabled } = input;
  const modules = [...new Set(input.modules)];
  const names = modules.map(module => key(module, role));
  const includesLeaveCc = role === 'cc' && modules.includes('leave');
  const lists = await readLists(tx, includesLeaveCc ? [...names, legacy] : names);
  const previous = lists.get(legacy);
  const legacyLeave = hasLegacyLeaveAccess(previous, employeeId, code);
  const changes: string[] = [];
  for (const name of names) {
    if (enabled && legacyLeave && name === key('leave', 'cc')) continue;
    const ids = lists.get(name) ?? new Set<string>();
    if (ids.has(employeeId) === enabled) continue;
    if (enabled) ids.add(employeeId);
    else ids.delete(employeeId);
    await saveList(tx, name, ids);
    changes.push(name);
  }
  if (!enabled && previous && legacyLeave) {
    previous.delete(employeeId);
    if (code) previous.delete(code);
    await saveList(tx, legacy, previous);
    changes.push(legacy);
  }
  return changes;
}

export async function changeRequestAccess(input: AccessChangeInput, actorId: string) {
  const { employeeId, role, enabled } = input;
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended('request_record_access', 0))`;
    const employee = await tx.employees.findFirst({
      where: { id: employeeId, ...(enabled && { deleted_at: null, status: 'active' }) }, select: employeeSelect,
    });
    if (!employee) throw new ValidationError('Unknown or unavailable employee');
    const changes = await updateLists(tx, input, employee.employee_code);
    if (changes.length) await tx.audit_logs.create({ data: {
      module: 'settings', action: 'updated', entity_type: 'request_access', entity_id: employeeId,
      description: 'Request access ' + (enabled ? 'granted' : 'revoked'),
      metadata: { actorId, role, operation: enabled ? 'granted' : 'revoked', changes },
    } });
  }, { maxWait: 2000, timeout: 5000 });
}

export async function notifyRequestCc(tx: Tx, module: string, id: string, branchId: string | null, outcome: string, exclude: string[] = []) {
  const parsed = requestType.safeParse(module);
  if (!parsed.success) return;
  const name = key(parsed.data, 'cc');
  const ids = (await readLists(tx, [name])).get(name);
  if (!ids?.size) return;
  const employees = await tx.employees.findMany({
    where: { id: { in: [...ids] }, deleted_at: null, status: 'active' },
    select: { ...employeeSelect, email: true, phone: true },
  });
  const accounts = await resolveReviewerAccounts(tx, employees);
  const recipients = new Set(accounts.flatMap(account => account.userIds));
  for (const userId of exclude) recipients.delete(userId);
  if (!recipients.size) return;
  const label = moduleLabels[parsed.data];
  const asset = parsed.data === 'asset_purchase' || parsed.data === 'asset_repair';
  await tx.notifications.createMany({ data: [...recipients].map(recipient => ({
    recipient_user_id: recipient, entity_id: id, branch_id: branchId, type: 'info',
    source: notificationSources[parsed.data],
    title: (asset ? 'Asset request: ' : '') + label + ' (CC)', message: label + ' · ' + outcome,
  })) });
}

export function userRequestModules(employeeId?: string | null) {
  return readableRequestModules(prisma, employeeId);
}
