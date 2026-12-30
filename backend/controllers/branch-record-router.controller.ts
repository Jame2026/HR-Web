import { Router, type Request } from 'express';
import { z } from 'zod';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { hasModelField, parseModelData, serializeModelRow } from '../services/model-fields.js';
import { AppError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { recordRouterService } from '../services/record-router.service.js';

const uuid = z.uuid();

async function allowed(req: Request, module: string, branchId: string | null) {
  const access = await getModuleAccess(req, module);
  if (access.global) return true;
  if (!access.hasModule) return false;
  return access.branchId ? branchId === access.branchId : true;
}

function parseFilterValue(value: string): string | boolean {
  if (value === 'true') return true;
  return value === 'false' ? false : value;
}

export interface BranchWriteContext {
  req: Request;
  action: 'create' | 'update' | 'delete';
  data: Record<string, unknown>;
  row?: Record<string, any>;
  branchId: string | null;
}

export interface BranchRecordConfig {
  beforeWrite?: (context: BranchWriteContext) => void | Promise<void>;
  model: string;
  module: string;
  parent?: { column: string; model: string };
  publicRead?: boolean;
  branchScopedRead?: boolean;
  fieldModules?: Record<string, string>;
  createAllowed?: Record<string, unknown[]>;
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

  async function assertWrite(req: Request, branchId: string | null, keys: string[]) {
    if (!(await allowed(req, config.module, branchId))) throw new ForbiddenError(`Access to ${config.module} is not permitted for this branch`);
    const restrictedFields = keys.flatMap((key) => {
      const module = config.fieldModules?.[key];
      return module ? [{ key, module }] : [];
    });
    const permissions = await Promise.all(restrictedFields.map(({ module }) => allowed(req, module, branchId)));
    const deniedIndex = permissions.findIndex((permitted) => !permitted);
    if (deniedIndex !== -1) {
      const { key, module } = restrictedFields[deniedIndex];
      throw new ForbiddenError(`${module} access is required to change ${key}`);
    }
  }
  async function parentBranch(value: unknown) {
    if (!config.parent) return null;
    if (typeof value !== 'string' || !uuid.safeParse(value).success) throw new ValidationError(`${config.parent.column} is required`);
    const parent = await recordRouterService.findFirst(config.parent.model, { where: { id: value }, select: { branch_id: true } });
    if (!parent) throw new ValidationError(`${config.parent.column} does not exist`);
    return parent.branch_id ?? null;
  }
  async function load(id: string) {
    if (!uuid.safeParse(id).success) throw new ValidationError('Invalid ID');
    const row = await recordRouterService.findFirst(config.model, { where: { id, ...notDeleted }, ...(include ? { include } : {}) });
    if (!row) throw new NotFoundError('Record not found');
    return row;
  }

  /** The only branches this caller may read (null = company-wide rows), or undefined when unrestricted. */
  async function readableBranches(req: Request): Promise<Array<string | null> | undefined> {
    if (!config.branchScopedRead) return undefined;
    const access = await getModuleAccess(req, config.module);
    if (access.global) return undefined;
    return access.branchId ? [null, access.branchId] : [null];
  }

  function listWhere(query: Request['query']): Record<string, unknown> {
    const includeDeleted = query.includeDeleted;
    if (includeDeleted !== undefined && includeDeleted !== 'true' && includeDeleted !== 'false') throw new ValidationError('includeDeleted must be true or false');
    if (includeDeleted === 'true' && !config.softDelete) throw new ValidationError('This record type does not support deleted rows');
    const where: Record<string, unknown> = includeDeleted === 'true' ? {} : { ...notDeleted };
    const { include: _include, includeDeleted: _includeDeleted, ...filters } = query;
    for (const [key, value] of Object.entries(filters)) {
      if (!config.filters.includes(key) || typeof value !== 'string') throw new ValidationError(`Unsupported filter: ${key}`);
      const values = value.split(',').slice(0, 500).map(parseFilterValue);
      const parsed = values.map((item) => parseModelData(config.model, { [key]: item }, { mode: 'update', protected: [] }));
      const invalid = parsed.find((result) => result.errors.length);
      if (invalid) throw new ValidationError(`Invalid filter value for ${key}`, { errors: invalid.errors });
      const typed = parsed.map((result) => result.data[key]);
      where[key] = typed.length > 1 ? { in: typed } : typed[0];
    }
    return where;
  }

  function listRelations(includeParam: unknown): Record<string, true> | undefined {
    let relations: Record<string, true> | undefined;
    if (includeParam !== undefined) {
      if (typeof includeParam !== 'string') throw new ValidationError('Unsupported include');
      relations = {};
      for (const token of includeParam.split(',').map((item) => item.trim()).filter(Boolean)) {
        if (!config.relations?.includes(token)) throw new ValidationError(`Unsupported include: ${token}`);
        relations[token] = true;
      }
    }
    return relations;
  }

  router.get('/', async (req, res, next) => {
    try {
      const where = listWhere(req.query);
      const relations = listRelations(req.query.include);
      const access = await getModuleAccess(req, config.module);
      let scope: Record<string, unknown> = {};
      if (!config.publicRead && !access.global) {
        if (!access.hasModule) return res.json({ success: true, data: [] });
        if (access.branchId) scope = config.parent ? { [config.parent.model]: { branch_id: access.branchId } } : { branch_id: access.branchId };
      }
      const readable = await readableBranches(req);
      if (readable) scope = { OR: readable.map((branch_id) => ({ branch_id })) };
      const rows = await recordRouterService.findMany(config.model, { where: { ...where, ...scope }, orderBy: config.orderBy, take: 2000, ...(relations ? { include: relations } : {}) });
      res.json({ success: true, data: rows.map(serialize) });
    } catch (error) { next(error); }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const row = await load(req.params.id);
      if (!config.publicRead && !(await allowed(req, config.module, ownBranchOf(row)))) throw new ForbiddenError();
      const readable = await readableBranches(req);
      if (readable && !readable.includes(ownBranchOf(row))) throw new NotFoundError('Record not found');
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
      await config.beforeWrite?.({ req, action: 'create', data, branchId });
      const row = await recordRouterService.create(config.model, { data });
      await recordRouterService.audit(req, config.module, config.model, 'created', row.id, branchId);
      res.status(201).json({ success: true, data: serialize(row) });
    } catch (error) { next(error); }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const { data, errors } = parseModelData(config.model, req.body, { mode: 'update', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid update', { errors });
      const row = await load(req.params.id);
      const branchId = ownBranchOf(row);
      await assertWrite(req, branchId, Object.keys(data));
      if (!config.parent && 'branch_id' in data && data.branch_id !== row.branch_id) await assertWrite(req, (data.branch_id as string | null) ?? null, []);
      if (config.parent && config.parent.column in data) await assertWrite(req, await parentBranch(data[config.parent.column]), []);
      await config.beforeWrite?.({ req, action: 'update', data, row, branchId });
      const touched = hasModelField(config.model, 'updated_at') ? { updated_at: new Date() } : {};
      const updated = await recordRouterService.update(config.model, { where: { id: row.id }, data: { ...data, ...touched } });
      await recordRouterService.audit(req, config.module, config.model, 'updated', row.id, branchId);
      res.json({ success: true, data: serialize(updated) });
    } catch (error) { next(error); }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      if (config.allowDelete === false) throw new AppError('Deleting these records is not supported', 405);
      const row = await load(req.params.id);
      const branchId = ownBranchOf(row);
      await assertWrite(req, branchId, []);
      await config.beforeWrite?.({ req, action: 'delete', data: {}, row, branchId });
      if (config.softDelete) await recordRouterService.update(config.model, { where: { id: row.id }, data: {
        deleted_at: new Date(),
        ...(hasModelField(config.model, 'deleted_by') ? { deleted_by: req.user?.email || req.user?.id || null } : {}),
      } });
      else await recordRouterService.delete(config.model, { where: { id: row.id } });
      await recordRouterService.audit(req, config.module, config.model, 'deleted', row.id, branchId);
      res.json({ success: true, data: { id: row.id } });
    } catch (error) { next(error); }
  });

  return router;
}
