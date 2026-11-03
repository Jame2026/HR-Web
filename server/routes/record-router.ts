import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { employeeScopeWhere, getModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { hasModelField, parseModelData, serializeModelRow } from '../services/model-fields.js';
import { projectEmployee } from '../services/employee-projection.js';
import { AppError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';

/**
 * CRUD for a table whose rows belong to an employee, under the module + branch rule:
 * list/read scoped through the owning employee; writes need the module for that employee's branch;
 * an employee may change `selfFields` on their own rows (and create own rows when `selfCreate`).
 */
export interface RecordConfig {
  /** Prisma model (and delegate) name. */
  model: string;
  module: string;
  /** Relation names from this model to its `employees` relation, e.g. ['onboarding_requests', 'employees']. */
  ownerPath: string[];
  /** On create: the column that identifies the owner, and the model it points to ('employees' or a parent). */
  ownerColumn: string;
  ownerModel: string;
  /** Relation path from ownerModel to employees (empty when ownerModel is 'employees'). */
  ownerModelPath: string[];
  selfFields?: string[];
  selfCreate?: boolean;
  softDelete?: boolean;
  /** false refuses DELETE (for tables without deleted_at where a hard delete would lose data). */
  allowDelete?: boolean;
  /** Query parameters accepted as equality filters on list. */
  filters: string[];
  orderBy?: Record<string, 'asc' | 'desc'>[];
  protectedFields?: string[];
  /**
   * Allows `?include=employee` when the owner relation is direct (ownerPath of length 1). Callers get basic
   * directory fields; those who may manage the row also get these extra employee columns (never pay data).
   */
  employeeExtraFields?: string[];
  /** Reference relations that may be embedded with ?include=<relation> (e.g. benefit_plans). */
  relations?: string[];
  /** Aliased employee relations, e.g. { reviewer: 'employees_performance_reviews_reviewer_idToemployees' }; always basic fields. */
  employeeAliases?: Record<string, string>;
}

type Owner = { employeeId: string; branchId: string | null };
const uuid = z.string().uuid();
const delegate = (model: string) => (prisma as unknown as Record<string, any>)[model];

function nestedSelect(path: string[]): Record<string, unknown> {
  return path.reduceRight<Record<string, unknown>>((inner, relation) => ({ [relation]: { select: inner } }), { id: true, branch_id: true });
}
function nestedWhere(path: string[], scope: Record<string, unknown>): Record<string, unknown> {
  return path.reduceRight<Record<string, unknown>>((inner, relation) => ({ [relation]: inner }), scope);
}
function pick(row: Record<string, any>, path: string[]): Owner | null {
  const employee = path.reduce<any>((value, relation) => value?.[relation], row);
  return employee ? { employeeId: employee.id, branchId: employee.branch_id ?? null } : null;
}

async function audit(req: Request, config: RecordConfig, action: string, id: string, owner: Owner | null) {
  try {
    await prisma.audit_logs.create({ data: {
      module: config.module, action, entity_type: config.model, entity_id: id, branch_id: owner?.branchId ?? null,
      actor_name: req.user?.email || req.user?.id || 'Unknown', actor_role: req.user?.role || 'Staff',
      description: `${action} ${config.model} ${id}`,
    } });
  } catch {
    // Audit must never fail the mutation itself.
  }
}

export function recordRouter(config: RecordConfig): Router {
  const router = Router();
  const blocked = new Set(['id', 'created_at', 'updated_at', 'deleted_at', 'deleted_by', ...(config.protectedFields || [])]);
  const self = new Set(config.selfFields || []);
  const notDeleted = config.softDelete ? { deleted_at: null } : {};
  const serialize = (row: Record<string, unknown>) => {
    const out = serializeModelRow(config.model, row);
    delete out.__owner;
    return out;
  };

  async function load(id: string) {
    if (!uuid.safeParse(id).success) throw new ValidationError('Invalid ID');
    const row = await delegate(config.model).findFirst({ where: { id, ...notDeleted }, include: nestedSelect(config.ownerPath) });
    if (!row) throw new NotFoundError('Record not found');
    return { row, owner: pick(row, config.ownerPath) };
  }

  async function ownerOf(value: unknown): Promise<Owner> {
    if (typeof value !== 'string' || !uuid.safeParse(value).success) throw new ValidationError(`${config.ownerColumn} is required`);
    const parent = await delegate(config.ownerModel).findFirst({
      where: { id: value, ...(config.ownerModel === 'employees' || config.softDelete ? { deleted_at: null } : {}) },
      select: config.ownerModel === 'employees' ? { id: true, branch_id: true } : nestedSelect(config.ownerModelPath),
    });
    const owner = parent && (config.ownerModel === 'employees' ? { employeeId: parent.id, branchId: parent.branch_id ?? null } : pick(parent, config.ownerModelPath));
    if (!owner) throw new ValidationError(`${config.ownerColumn} does not exist`);
    return owner;
  }

  const canManage = (access: ModuleAccess, owner: Owner | null) =>
    Boolean(owner && canAccessRecord(access, { employeeId: owner.employeeId, branchId: owner.branchId }, { allowOwn: false }));

  const relation = config.ownerPath.length === 1 ? config.ownerPath[0] : null;
  const extra = new Set(config.employeeExtraFields || []);
  /** Parses ?include=employee|employees,<relation>; returns a Prisma include or null when nothing was asked. */
  function includeFor(value: unknown): Record<string, unknown> | null {
    if (value === undefined) return null;
    if (typeof value !== 'string') throw new ValidationError('Unsupported include');
    const out: Record<string, unknown> = {};
    for (const token of value.split(',').map((item) => item.trim()).filter(Boolean)) {
      if ((token === 'employee' || token === 'employees') && relation && config.employeeExtraFields) {
        out[relation] = { include: { branches: { select: { id: true, name: true } } } };
      } else if (config.relations?.includes(token)) {
        out[token] = true;
      } else if (config.employeeAliases?.[token]) {
        out[config.employeeAliases[token]] = true;
      } else {
        throw new ValidationError(`Unsupported include: ${token}`);
      }
    }
    return out;
  }
  function attachEmployee(access: ModuleAccess, row: Record<string, any>) {
    const employee = relation ? row[relation] : null;
    const out = serialize(row);
    for (const [alias, name] of Object.entries(config.employeeAliases || {})) {
      if (name in out) {
        out[alias] = out[name] ? projectEmployee(out[name] as Record<string, unknown>, false) : null;
        delete out[name];
      }
    }
    if (employee && relation) {
      const basic = projectEmployee(employee, false);
      const manage = canManage(access, { employeeId: employee.id, branchId: employee.branch_id ?? null });
      const extras = manage ? Object.fromEntries(Object.entries(employee).filter(([key]) => extra.has(key))) : {};
      out[relation] = projectEmployee({ ...basic, ...extras }, true);
    }
    return out;
  }

  router.get('/', async (req, res, next) => {
    try {
      const includeDeleted = req.query.includeDeleted;
      if (includeDeleted !== undefined && includeDeleted !== 'true' && includeDeleted !== 'false') throw new ValidationError('includeDeleted must be true or false');
      if (includeDeleted === 'true' && !config.softDelete) throw new ValidationError('This record type does not support deleted rows');
      const where: Record<string, unknown> = includeDeleted === 'true' ? {} : { ...notDeleted };
      const { include, includeDeleted: _includeDeleted, ...filters } = req.query;
      for (const [key, value] of Object.entries(filters)) {
        if (!config.filters.includes(key) || typeof value !== 'string') throw new ValidationError(`Unsupported filter: ${key}`);
        // Type-check each value against its column (UUIDs, booleans, numbers) so bad input is a 400, not a database error.
        const values = value.split(',').slice(0, 500).map((item) => (item === 'true' ? true : item === 'false' ? false : item));
        const parsed = values.map((item) => parseModelData(config.model, { [key]: item }, { mode: 'update', protected: [] }));
        const invalid = parsed.find((result) => result.errors.length);
        if (invalid) throw new ValidationError(`Invalid filter value for ${key}`, { errors: invalid.errors });
        const typed = parsed.map((result) => result.data[key]);
        where[key] = typed.length > 1 ? { in: typed } : typed[0];
      }
      const access = await getModuleAccess(req, config.module);
      const relations = includeFor(include);
      const rows = await delegate(config.model).findMany({
        where: { ...where, ...nestedWhere(config.ownerPath, employeeScopeWhere(access)) },
        orderBy: config.orderBy, take: 2000,
        ...(relations ? { include: relations } : {}),
      });
      res.json({ success: true, data: rows.map((row: Record<string, unknown>) => (relations ? attachEmployee(access, row) : serialize(row))) });
    } catch (error) { next(error); }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const { row, owner } = await load(req.params.id);
      const access = await getModuleAccess(req, config.module);
      if (!(owner && canAccessRecord(access, owner))) throw new ForbiddenError();
      const relations = includeFor(req.query.include);
      if (relations) {
        const full = await delegate(config.model).findFirst({ where: { id: row.id }, include: relations });
        return res.json({ success: true, data: attachEmployee(access, full) });
      }
      res.json({ success: true, data: serialize(row) });
    } catch (error) { next(error); }
  });

  router.post('/', async (req, res, next) => {
    try {
      const { data, errors } = parseModelData(config.model, req.body, { mode: 'create', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid record', { errors });
      const owner = await ownerOf(data[config.ownerColumn]);
      const access = await getModuleAccess(req, config.module);
      const ownCreate = config.selfCreate && owner.employeeId === access.employeeId;
      if (!ownCreate && !canManage(access, owner)) throw new ForbiddenError(`Access to ${config.module} is not permitted for this employee`);
      const row = await delegate(config.model).create({ data });
      await audit(req, config, 'created', row.id, owner);
      res.status(201).json({ success: true, data: serialize(row) });
    } catch (error) { next(error); }
  });

  router.patch('/:id', async (req, res, next) => {
    try {
      const { data, errors } = parseModelData(config.model, req.body, { mode: 'update', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid update', { errors });
      const { row, owner } = await load(req.params.id);
      const access = await getModuleAccess(req, config.module);
      const ownSelfEdit = owner?.employeeId === access.employeeId && Object.keys(data).every((key) => self.has(key));
      if (!ownSelfEdit && !canManage(access, owner)) throw new ForbiddenError(`Access to ${config.module} is not permitted for this employee`);
      if (config.ownerColumn in data && data[config.ownerColumn] !== row[config.ownerColumn]) {
        if (!canManage(access, await ownerOf(data[config.ownerColumn]))) throw new ForbiddenError('Moving this record to that employee is not permitted');
      }
      const touched = hasModelField(config.model, 'updated_at') ? { updated_at: new Date() } : {};
      const updated = await delegate(config.model).update({ where: { id: row.id }, data: { ...data, ...touched } });
      await audit(req, config, 'updated', row.id, owner);
      res.json({ success: true, data: serialize(updated) });
    } catch (error) { next(error); }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      if (config.allowDelete === false) throw new AppError('Deleting these records is not supported', 405);
      const { row, owner } = await load(req.params.id);
      const access = await getModuleAccess(req, config.module);
      if (!canManage(access, owner)) throw new ForbiddenError(`Access to ${config.module} is not permitted for this employee`);
      if (config.softDelete) await delegate(config.model).update({ where: { id: row.id }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user?.id || null } });
      else await delegate(config.model).delete({ where: { id: row.id } });
      await audit(req, config, 'deleted', row.id, owner);
      res.json({ success: true, data: { id: row.id } });
    } catch (error) { next(error); }
  });

  return router;
}

/**
 * CRUD for a table owned by a branch (configuration, expenses, payroll runs) under the module + branch rule.
 * The branch comes from `branch_id` on the row, or from a parent row (`parent`). Rows without a branch need a
 * company-wide role. `fieldModules` lets specific fields require another module (e.g. status → approval).
 */
export interface BranchRecordConfig {
  model: string;
  module: string;
  parent?: { column: string; model: string };
  publicRead?: boolean;
  fieldModules?: Record<string, string>;
  /** Initial values allowed on create without the field's module (e.g. status: ['draft', 'pending']). */
  createAllowed?: Record<string, unknown[]>;
  /** Reference relations that may be embedded with ?include=<relation> (e.g. branches). */
  relations?: string[];
  softDelete?: boolean;
  allowDelete?: boolean;
  filters: string[];
  orderBy?: Record<string, 'asc' | 'desc'>[];
  protectedFields?: string[];
}

export function branchRecordRouter(config: BranchRecordConfig): Router {
  const router = Router();
  const blocked = new Set(['id', 'created_at', 'updated_at', 'deleted_at', 'deleted_by', ...(config.protectedFields || [])]);
  const notDeleted = config.softDelete ? { deleted_at: null } : {};
  const serialize = (row: Record<string, unknown>) => serializeModelRow(config.model, row);
  const ownBranchOf = (row: Record<string, any>) => (config.parent ? row[config.parent.model]?.branch_id : row.branch_id) ?? null;
  const include = config.parent ? { [config.parent.model]: { select: { branch_id: true } } } : undefined;

  async function allowed(req: Request, module: string, branchId: string | null) {
    const access = await getModuleAccess(req, module);
    if (access.global) return true;
    if (!access.hasModule) return false;
    return access.branchId ? branchId === access.branchId : true;
  }
  async function assertWrite(req: Request, branchId: string | null, keys: string[]) {
    if (!(await allowed(req, config.module, branchId))) throw new ForbiddenError(`Access to ${config.module} is not permitted for this branch`);
    for (const key of keys) {
      const module = config.fieldModules?.[key];
      if (module && !(await allowed(req, module, branchId))) throw new ForbiddenError(`${module} access is required to change ${key}`);
    }
  }
  async function parentBranch(value: unknown) {
    if (!config.parent) return null;
    if (typeof value !== 'string' || !uuid.safeParse(value).success) throw new ValidationError(`${config.parent.column} is required`);
    const parent = await delegate(config.parent.model).findFirst({ where: { id: value }, select: { branch_id: true } });
    if (!parent) throw new ValidationError(`${config.parent.column} does not exist`);
    return parent.branch_id ?? null;
  }
  async function load(id: string) {
    if (!uuid.safeParse(id).success) throw new ValidationError('Invalid ID');
    const row = await delegate(config.model).findFirst({ where: { id, ...notDeleted }, ...(include ? { include } : {}) });
    if (!row) throw new NotFoundError('Record not found');
    return row;
  }

  router.get('/', async (req, res, next) => {
    try {
      const includeDeleted = req.query.includeDeleted;
      if (includeDeleted !== undefined && includeDeleted !== 'true' && includeDeleted !== 'false') throw new ValidationError('includeDeleted must be true or false');
      if (includeDeleted === 'true' && !config.softDelete) throw new ValidationError('This record type does not support deleted rows');
      const where: Record<string, unknown> = includeDeleted === 'true' ? {} : { ...notDeleted };
      const { include: includeParam, includeDeleted: _includeDeleted, ...filters } = req.query;
      for (const [key, value] of Object.entries(filters)) {
        if (!config.filters.includes(key) || typeof value !== 'string') throw new ValidationError(`Unsupported filter: ${key}`);
        const values = value.split(',').slice(0, 500).map((item) => (item === 'true' ? true : item === 'false' ? false : item));
        const parsed = values.map((item) => parseModelData(config.model, { [key]: item }, { mode: 'update', protected: [] }));
        const invalid = parsed.find((result) => result.errors.length);
        if (invalid) throw new ValidationError(`Invalid filter value for ${key}`, { errors: invalid.errors });
        const typed = parsed.map((result) => result.data[key]);
        where[key] = typed.length > 1 ? { in: typed } : typed[0];
      }
      let relations: Record<string, true> | undefined;
      if (includeParam !== undefined) {
        if (typeof includeParam !== 'string') throw new ValidationError('Unsupported include');
        relations = {};
        for (const token of includeParam.split(',').map((item) => item.trim()).filter(Boolean)) {
          if (!config.relations?.includes(token)) throw new ValidationError(`Unsupported include: ${token}`);
          relations[token] = true;
        }
      }
      const access = await getModuleAccess(req, config.module);
      let scope: Record<string, unknown> = {};
      if (!config.publicRead && !access.global) {
        if (!access.hasModule) return res.json({ success: true, data: [] });
        if (access.branchId) scope = config.parent ? { [config.parent.model]: { branch_id: access.branchId } } : { branch_id: access.branchId };
      }
      const rows = await delegate(config.model).findMany({ where: { ...where, ...scope }, orderBy: config.orderBy, take: 2000, ...(relations ? { include: relations } : {}) });
      res.json({ success: true, data: rows.map(serialize) });
    } catch (error) { next(error); }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const row = await load(req.params.id);
      if (!config.publicRead && !(await allowed(req, config.module, ownBranchOf(row)))) throw new ForbiddenError();
      const { [config.parent?.model ?? '']: _parent, ...rest } = row;
      res.json({ success: true, data: serialize(config.parent ? rest : row) });
    } catch (error) { next(error); }
  });

  router.post('/', async (req, res, next) => {
    try {
      const { data, errors } = parseModelData(config.model, req.body, { mode: 'create', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid record', { errors });
      const branchId = config.parent ? await parentBranch(data[config.parent.column]) : ((data.branch_id as string | null) ?? null);
      const gated = Object.keys(data).filter((key) => !(config.createAllowed?.[key] || []).includes(data[key]));
      await assertWrite(req, branchId, gated);
      const row = await delegate(config.model).create({ data });
      await audit(req, config as unknown as RecordConfig, 'created', row.id, { employeeId: '', branchId });
      res.status(201).json({ success: true, data: serialize(row) });
    } catch (error) { next(error); }
  });

  router.patch('/:id', async (req, res, next) => {
    try {
      const { data, errors } = parseModelData(config.model, req.body, { mode: 'update', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid update', { errors });
      const row = await load(req.params.id);
      const branchId = ownBranchOf(row);
      await assertWrite(req, branchId, Object.keys(data));
      if (!config.parent && 'branch_id' in data && data.branch_id !== row.branch_id) await assertWrite(req, (data.branch_id as string | null) ?? null, []);
      if (config.parent && config.parent.column in data) await assertWrite(req, await parentBranch(data[config.parent.column]), []);
      const touched = hasModelField(config.model, 'updated_at') ? { updated_at: new Date() } : {};
      const updated = await delegate(config.model).update({ where: { id: row.id }, data: { ...data, ...touched } });
      await audit(req, config as unknown as RecordConfig, 'updated', row.id, { employeeId: '', branchId });
      res.json({ success: true, data: serialize(updated) });
    } catch (error) { next(error); }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      if (config.allowDelete === false) throw new AppError('Deleting these records is not supported', 405);
      const row = await load(req.params.id);
      const branchId = ownBranchOf(row);
      await assertWrite(req, branchId, []);
      if (config.softDelete) await delegate(config.model).update({ where: { id: row.id }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user?.id || null } });
      else await delegate(config.model).delete({ where: { id: row.id } });
      await audit(req, config as unknown as RecordConfig, 'deleted', row.id, { employeeId: '', branchId });
      res.json({ success: true, data: { id: row.id } });
    } catch (error) { next(error); }
  });

  return router;
}
