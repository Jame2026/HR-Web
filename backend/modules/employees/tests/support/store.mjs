import { jest } from '@jest/globals';
import { randomUUID } from 'node:crypto';

// Persistence-only test double. Application policies, services and transactions
// are exercised through HTTP; PostgreSQL-specific behavior remains unverified.
export function createStore() {
  // Keep Date instances in Jest's VM realm (native structuredClone uses the host realm).
  const clone = value => {
    if (value instanceof Date) return new Date(value.getTime());
    if (Array.isArray(value)) return value.map(clone);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
    return value;
  };
  const tables = {};
  let failAudit = false;
  const scalar = (value, condition) => {
    if (condition instanceof Date) return value instanceof Date && value.getTime() === condition.getTime();
    if (condition === null || typeof condition !== 'object') return value === condition;
    if (Array.isArray(condition.path)) value = condition.path.reduce((item, key) => item?.[key], value);
    const norm = v => condition.mode === 'insensitive' && typeof v === 'string' ? v.toLowerCase() : v;
    if ('equals' in condition && norm(value) !== norm(condition.equals)) return false;
    if ('not' in condition && scalar(value, condition.not)) return false;
    if ('in' in condition && !condition.in.map(norm).includes(norm(value))) return false;
    if ('notIn' in condition && condition.notIn.map(norm).includes(norm(value))) return false;
    if ('lt' in condition && !(value < condition.lt)) return false;
    if ('lte' in condition && !(value <= condition.lte)) return false;
    if ('gt' in condition && !(value > condition.gt)) return false;
    if ('gte' in condition && !(value >= condition.gte)) return false;
    if ('contains' in condition && !String(norm(value) ?? '').includes(norm(condition.contains))) return false;
    return true;
  };
  const matches = (row, where = {}) => Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some(part => matches(row, part));
    if (key === 'AND') return (Array.isArray(value) ? value : [value]).every(part => matches(row, part));
    if (key === 'employees_working_outside_employee_idToemployees' && row.employee_id) return matches(tables.employees.find(employee => employee.id === row.employee_id) ?? {}, value);
    if (key === 'employees' && row.employee_id) return matches(tables.employees.find(employee => employee.id === row.employee_id) ?? {}, value);
    return scalar(row[key], value);
  });
  const result = (row, args) => {
    if (!row) return null;
    const copy = clone(row);
    if (args.include?.employees_working_outside_employee_idToemployees && row.employee_id) copy.employees_working_outside_employee_idToemployees = clone(tables.employees.find(employee => employee.id === row.employee_id));
    if ((args.include?.employees || args.select?.employees) && row.employee_id) {
      const emp = tables.employees.find(employee => employee.id === row.employee_id);
      const empSelect = args.select?.employees?.select || args.include?.employees?.select;
      copy.employees = emp ? (empSelect ? result(emp, { select: empSelect }) : clone(emp)) : null;
    }
    if (args.include?.employee_movements && row.id) {
      const relation = args.include.employee_movements === true ? {} : args.include.employee_movements;
      let movements = tables.employee_movements.filter(movement => movement.employee_id === row.id && matches(movement, relation.where));
      const order = Array.isArray(relation.orderBy) ? relation.orderBy : relation.orderBy ? [relation.orderBy] : [];
      movements.sort((a, b) => { for (const part of order) for (const [key, direction] of Object.entries(part)) { const comparison = String(a[key] ?? '').localeCompare(String(b[key] ?? '')); if (comparison) return direction === 'desc' ? -comparison : comparison; } return 0; });
      if (relation.take !== undefined) movements = movements.slice(0, relation.take);
      copy.employee_movements = movements.map(movement => result(movement, { select: relation.select }));
    }
    if (args.select) return Object.fromEntries(Object.entries(args.select).filter(([, value]) => value).map(([key]) => [key, copy[key] ?? null]));
    return copy;
  };
  const prisma = {};
  for (const name of ['employees', 'employee_movements', 'work_locations', 'user_sessions', 'users', 'user_role_assignments', 'app_roles', 'system_settings', 'employee_settings', 'employee_field_settings', 'employee_rate_items', 'audit_logs', 'candidates', 'shift_assignments', 'attendance_records', 'interviews', 'leave_requests', 'payroll_records', 'it_assets', 'it_asset_requests', 'it_asset_approval_settings', 'it_tickets', 'working_outside', 'branches', 'meeting_rooms', 'room_bookings', 'training_courses', 'training_enrollments', 'notifications', 'fcm_tokens', 'announcements', 'announcement_acknowledgements', 'departments', 'divisions', 'tools', 'tool_assignments', 'tool_usages']) {
    tables[name] = [];
    const rows = () => tables[name];
    const find = args => rows().find(row => matches(row, args.where));
    const create = ({ data }) => {
      if (name === 'audit_logs' && failAudit) throw new Error('Injected audit failure');
      const row = { id: randomUUID(), deleted_at: null, revoked_at: null, created_at: new Date(), ...(name === 'employee_movements' ? { updated_at: new Date(), application_status: null, employee_delta: null } : {}), ...clone(data) };
      rows().push(row);
      return clone(row);
    };
    const update = args => { const row = find(args); if (!row) throw new Error(`Missing ${name} fixture`); Object.assign(row, clone(args.data)); return result(row, args); };
    prisma[name] = {
      findFirst: jest.fn(async (args = {}) => result(find(args), args)),
      findUnique: jest.fn(async (args = {}) => result(find(args), args)),
      findUniqueOrThrow: jest.fn(async (args = {}) => { const row = find(args); if (!row) throw new Error(`Missing ${name} fixture`); return result(row, args); }),
      findMany: jest.fn(async (args = {}) => {
        let found = rows().filter(row => matches(row, args.where));
        const order = Array.isArray(args.orderBy) ? args.orderBy : args.orderBy ? [args.orderBy] : [];
        found.sort((a, b) => { for (const part of order) for (const [key, direction] of Object.entries(part)) { const comparison = String(a[key] ?? '').localeCompare(String(b[key] ?? '')); if (comparison) return direction === 'desc' ? -comparison : comparison; } return 0; });
        return found.slice(args.skip ?? 0, args.take === undefined ? undefined : (args.skip ?? 0) + args.take).map(row => result(row, args));
      }),
      count: jest.fn(async (args = {}) => rows().filter(row => matches(row, args.where)).length),
      create: jest.fn(async args => create(args)),
      update: jest.fn(async args => update(args)),
      updateMany: jest.fn(async ({ where, data }) => { let count = 0; for (const row of rows()) if (matches(row, where)) { Object.assign(row, clone(data)); count++; } return { count }; }),
      deleteMany: jest.fn(async ({ where }) => { const before = rows().length; tables[name] = rows().filter(row => !matches(row, where)); return { count: before - tables[name].length }; }),
      upsert: jest.fn(async args => find(args) ? update({ where: args.where, data: args.update }) : create({ data: args.create })),
      createMany: jest.fn(async ({ data }) => { for (const row of data) create({ data: row }); return { count: data.length }; }),
    };
  }
  prisma.$transaction = jest.fn(async callback => {
    const snapshot = clone(tables);
    try { return await callback(prisma); }
    catch (error) { Object.assign(tables, snapshot); throw error; }
  });
  prisma.$executeRaw = jest.fn(async () => 1);
  prisma.$queryRaw = jest.fn(async (strings, suffix, excludeId) => {
    if (Array.from(strings ?? []).join('').includes('FOR UPDATE')) return tables.employees.filter(row => row.id === suffix).map(({ id }) => ({ id }));
    if (String(strings?.[0] ?? '').includes('room_booking_idempotency')) return [];
    return tables.employees.filter(row => row.deleted_at === null && row.id !== excludeId && String(row.phone ?? '').replace(/\D/g, '').endsWith(suffix.slice(1))).slice(0, 20);
  });
  return { prisma, tables, reset() { for (const key of Object.keys(tables)) tables[key] = []; failAudit = false; }, failAudit() { failAudit = true; } };
}
