import { Router, type Request } from 'express';
import { z } from 'zod';
import { employeeScopeWhere, getModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { hasModelField, parseModelData, serializeModelRow } from '../services/model-fields.js';
import { projectEmployee } from '../modules/employees/mappers/employee-projection.js';
import { AppError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { recordRouterService } from '../services/record-router.service.js';
import { assertStorageUrl } from '../modules/documents-storage/services/storage-url-policy.js';

export interface RecordConfig {
  model: string;
  module: string;
  auditModule?: string;
  ownerPath: string[];
  ownerColumn: string;
  ownerModel: string;
  ownerModelPath: string[];
  selfFields?: string[];
  selfCreate?: boolean;
  selfDelete?: boolean;
  selfCreateFields?: string[];
  selfValues?: Record<string, readonly unknown[]>;
  selfRowAllowed?: (row: Record<string, any>, employeeId: string) => boolean;
  selfActorField?: string;
  sameOwnerLinks?: Array<{ column: string; model: string; employeeColumn: string }>;
  storageUrlFields?: string[];
  /** Rule between a row and its owner, checked on create and whenever one of `columns` changes. */
  linkCheck?: { columns: string[]; check: (row: Record<string, unknown>, owner: { employeeId: string; branchId: string | null }) => Promise<void> };
  selfCreateCheck?: (data: Record<string, unknown>, owner: { employeeId: string; branchId: string | null }) => Promise<void>;
  selfHiddenFields?: string[];
  selfPresent?: (out: Record<string, unknown>) => void;
  selfVisible?: (row: Record<string, any>) => boolean;
  softDelete?: boolean;
  allowDelete?: boolean;
  filters: string[];
  orderBy?: Record<string, 'asc' | 'desc'>[];
  protectedFields?: string[];
  employeeExtraFields?: string[];
  relations?: string[];
  employeeAliases?: Record<string, string>;
}

type Owner = { employeeId: string; branchId: string | null };
const uuid = z.uuid();

function parseFilterValue(value: string): string | boolean {
  if (value === 'true') return true;
  return value === 'false' ? false : value;
}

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
    const row = await recordRouterService.findFirst(config.model, { where: { id, ...notDeleted }, include: nestedSelect(config.ownerPath) });
    if (!row) throw new NotFoundError('Record not found');
    return { row, owner: pick(row, config.ownerPath) };
  }

  async function ownerOf(value: unknown): Promise<Owner> {
    if (typeof value !== 'string' || !uuid.safeParse(value).success) throw new ValidationError(`${config.ownerColumn} is required`);
    const parent = await recordRouterService.findFirst(config.ownerModel, {
      where: { id: value, ...(config.ownerModel === 'employees' || config.softDelete ? { deleted_at: null } : {}) },
      select: config.ownerModel === 'employees' ? { id: true, branch_id: true } : nestedSelect(config.ownerModelPath),
    });
    const owner = parent && (config.ownerModel === 'employees' ? { employeeId: parent.id, branchId: parent.branch_id ?? null } : pick(parent, config.ownerModelPath));
    if (!owner) throw new ValidationError(`${config.ownerColumn} does not exist`);
    return owner;
  }

  const canManage = (access: ModuleAccess, owner: Owner | null) =>
    Boolean(owner && canAccessRecord(access, { employeeId: owner.employeeId, branchId: owner.branchId }, { allowOwn: false }));

  function assertSelfValues(data: Record<string, unknown>) {
    for (const [field, allowed] of Object.entries(config.selfValues || {})) {
      if (field in data && !allowed.includes(data[field])) throw new ForbiddenError(`You cannot set ${field} to this value on your own record`);
    }
  }

  async function assertSameOwnerLinks(data: Record<string, unknown>, employeeId: string) {
    const links = (config.sameOwnerLinks || []).filter((link) => data[link.column] !== undefined && data[link.column] !== null);
    for (const link of links) {
      const value = data[link.column];
      if (typeof value !== 'string' || !uuid.safeParse(value).success) throw new ValidationError(`${link.column} is invalid`);
    }
    const parents = await Promise.all(links.map((link) =>
      recordRouterService.findFirst(link.model, { where: { id: data[link.column] }, select: { [link.employeeColumn]: true } })));
    links.forEach((link, index) => {
      const parent = parents[index];
      if (!parent) throw new ValidationError(`${link.column} does not exist`);
      if (parent[link.employeeColumn] !== employeeId) throw new ForbiddenError(`${link.column} belongs to a different employee`);
    });
  }

  function assertStorageUrls(req: Request, data: Record<string, unknown>, current?: Record<string, unknown>) {
    for (const field of config.storageUrlFields || []) assertStorageUrl(req, field, data[field], current?.[field]);
  }

  const rowOwnerId = (row: Record<string, any>) =>
    (config.ownerModel === 'employees' ? row[config.ownerColumn] : pick(row, config.ownerPath)?.employeeId) ?? null;
  const ownOnly = (access: ModuleAccess, row: Record<string, any>) =>
    !access.global && !access.hasModule && Boolean(access.employeeId) && rowOwnerId(row) === access.employeeId;
  const visibleTo = (access: ModuleAccess, row: Record<string, any>) =>
    !config.selfVisible || !ownOnly(access, row) || config.selfVisible(row);
  function present(access: ModuleAccess, row: Record<string, any>, out: Record<string, unknown>) {
    if (!ownOnly(access, row)) return out;
    for (const field of config.selfHiddenFields || []) delete out[field];
    config.selfPresent?.(out);
    return out;
  }

  const relation = config.ownerPath.length === 1 ? config.ownerPath[0] : null;
  const extra = new Set(config.employeeExtraFields || []);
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
        const values = value.split(',').slice(0, 500).map(parseFilterValue);
        const parsed = values.map((item) => parseModelData(config.model, { [key]: item }, { mode: 'update', protected: [] }));
        const invalid = parsed.find((result) => result.errors.length);
        if (invalid) throw new ValidationError(`Invalid filter value for ${key}`, { errors: invalid.errors });
        const typed = parsed.map((result) => result.data[key]);
        where[key] = typed.length > 1 ? { in: typed } : typed[0];
      }
      const access = await getModuleAccess(req, config.module);
      const relations = includeFor(include);
      const rows = await recordRouterService.findMany(config.model, {
        where: { ...where, ...nestedWhere(config.ownerPath, employeeScopeWhere(access)) },
        orderBy: config.orderBy, take: 2000,
        ...(relations ? { include: relations } : {}),
      });
      res.json({ success: true, data: rows
        .filter((row: Record<string, unknown>) => visibleTo(access, row))
        .map((row: Record<string, unknown>) => present(access, row, relations ? attachEmployee(access, row) : serialize(row))) });
    } catch (error) { next(error); }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const { row, owner } = await load(req.params.id);
      const access = await getModuleAccess(req, config.module);
      if (!(owner && canAccessRecord(access, owner))) throw new ForbiddenError();
      if (!visibleTo(access, row)) throw new NotFoundError('Record not found');
      const relations = includeFor(req.query.include);
      if (relations) {
        const full = await recordRouterService.findFirst(config.model, { where: { id: row.id }, include: relations });
        return res.json({ success: true, data: present(access, full, attachEmployee(access, full)) });
      }
      res.json({ success: true, data: present(access, row, serialize(row)) });
    } catch (error) { next(error); }
  });

  router.post('/', async (req, res, next) => {
    try {
      const { data, errors } = parseModelData(config.model, req.body, { mode: 'create', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid record', { errors });
      const owner = await ownerOf(data[config.ownerColumn]);
      const access = await getModuleAccess(req, config.module);
      const manager = canManage(access, owner);
      const ownCreate = config.selfCreate && owner.employeeId === access.employeeId;
      if (!ownCreate && !manager) throw new ForbiddenError(`Access to ${config.module} is not permitted for this employee`);
      if (!manager) {
        if (config.selfCreateFields) {
          const allowed = new Set([config.ownerColumn, ...config.selfCreateFields]);
          const extra = Object.keys(data).filter((key) => !allowed.has(key));
          if (extra.length) throw new ForbiddenError(`You cannot set these fields on your own record: ${extra.join(', ')}`);
        }
        assertSelfValues(data);
        await config.selfCreateCheck?.(data, owner);
      }
      await config.linkCheck?.check(data, owner);
      await assertSameOwnerLinks(data, owner.employeeId);
      assertStorageUrls(req, data);
      const row = await recordRouterService.create(config.model, { data });
      await recordRouterService.audit(req, config.auditModule ?? config.module, config.model, 'created', row.id, owner?.branchId ?? null);
      res.status(201).json({ success: true, data: present(access, row, serialize(row)) });
    } catch (error) { next(error); }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const { data, errors } = parseModelData(config.model, req.body, { mode: 'update', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid update', { errors });
      const { row, owner } = await load(req.params.id);
      const access = await getModuleAccess(req, config.module);
      const manager = canManage(access, owner);
      const ownSelfEdit = owner?.employeeId === access.employeeId && Object.keys(data).every((key) => self.has(key));
      if (!ownSelfEdit && !manager) throw new ForbiddenError(`Access to ${config.module} is not permitted for this employee`);
      if (!manager) {
        if (config.selfRowAllowed && !config.selfRowAllowed(row, access.employeeId!)) throw new ForbiddenError('This item is not yours to update');
        assertSelfValues(data);
        if (config.selfActorField) data[config.selfActorField] = req.user?.email || req.user?.id || null;
      }
      if ((config.sameOwnerLinks || []).some((link) => link.column in data) || config.ownerColumn in data) {
        const nextOwner = config.ownerColumn in data ? await ownerOf(data[config.ownerColumn]) : owner!;
        const merged = Object.fromEntries((config.sameOwnerLinks || []).map((link) => [link.column, link.column in data ? data[link.column] : row[link.column]]));
        await assertSameOwnerLinks(merged, nextOwner.employeeId);
      }
      if (config.linkCheck?.columns.some((column) => column in data && data[column] !== row[column])) {
        const nextOwner = config.ownerColumn in data ? await ownerOf(data[config.ownerColumn]) : owner!;
        await config.linkCheck.check({ ...row, ...data }, nextOwner);
      }
      assertStorageUrls(req, data, row);
      if (config.ownerColumn in data && data[config.ownerColumn] !== row[config.ownerColumn]) {
        if (!canManage(access, await ownerOf(data[config.ownerColumn]))) throw new ForbiddenError('Moving this record to that employee is not permitted');
      }
      const touched = hasModelField(config.model, 'updated_at') ? { updated_at: new Date() } : {};
      const updated = await recordRouterService.update(config.model, { where: { id: row.id }, data: { ...data, ...touched } });
      await recordRouterService.audit(req, config.auditModule ?? config.module, config.model, 'updated', row.id, owner?.branchId ?? null);
      res.json({ success: true, data: present(access, updated, serialize(updated)) });
    } catch (error) { next(error); }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      if (config.allowDelete === false) throw new AppError('Deleting these records is not supported', 405);
      const { row, owner } = await load(req.params.id);
      const access = await getModuleAccess(req, config.module);
      const ownDelete = Boolean(config.selfDelete && owner && access.employeeId && owner.employeeId === access.employeeId);
      if (!ownDelete && !canManage(access, owner)) throw new ForbiddenError(`Access to ${config.module} is not permitted for this employee`);
      if (config.softDelete) await recordRouterService.update(config.model, { where: { id: row.id }, data: {
        deleted_at: new Date(),
        ...(hasModelField(config.model, 'deleted_by') ? { deleted_by: req.user?.email || req.user?.id || null } : {}),
      } });
      else await recordRouterService.delete(config.model, { where: { id: row.id } });
      await recordRouterService.audit(req, config.auditModule ?? config.module, config.model, 'deleted', row.id, owner?.branchId ?? null);
      res.json({ success: true, data: { id: row.id } });
    } catch (error) { next(error); }
  });

  return router;
}

export { branchRecordRouter } from './branch-record-router.controller.js';
export type { BranchRecordConfig } from './branch-record-router.controller.js';
