import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/http-error.js';

const router = Router();
router.use(authenticate);

const yearSchema = z.coerce.number().int().min(2000).max(2100);
const uuidSchema = z.string().uuid();
const dateSchema = z.iso.date();
const holidaySchema = z.object({
  date: dateSchema,
  name: z.string().trim().min(1).max(200),
  local_name: z.string().trim().max(200).nullable().optional(),
  year: yearSchema,
  is_paid: z.boolean(),
  branch_id: uuidSchema.nullable().optional(),
}).strict().refine((value) => Number(value.date.slice(0, 4)) === value.year, {
  message: 'Year must match the holiday date', path: ['year'],
});
const typeSchema = z.object({
  code: z.string().trim().toUpperCase().min(1).max(20).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(1).max(200),
  remark: z.string().trim().max(500).nullable().optional(),
}).strict();
const defaultTypes = [
  { code: 'NYD', name: "New Year's Day", remark: 'Gregorian New Year' },
  { code: 'KNY', name: 'Khmer New Year', remark: 'Cambodian New Year' },
  { code: 'IWD', name: "International Women's Day", remark: null },
  { code: 'PCH', name: 'Pchum Ben', remark: null },
];

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError('Invalid holiday request', result.error.flatten());
  return result.data;
}

function serialize(row: { date: Date; [key: string]: unknown }) {
  return { ...row, date: row.date.toISOString().slice(0, 10) };
}

async function scope(req: Parameters<typeof authenticate>[0]) {
  if (!req.user?.id) throw new UnauthorizedError();
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { user_id: req.user.id },
        ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
      ],
    },
    include: { app_roles: true },
    orderBy: { updated_at: 'desc' },
  });
  const role = assignment?.app_roles;
  const branchId = role?.branch_id || req.user.branchId || null;
  const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
  return { branchId, global, canManage: global || Boolean(role?.allowed_modules.includes('leave-calendar')) };
}

function assertManage(access: Awaited<ReturnType<typeof scope>>, branchId: string | null) {
  if (!access.canManage || (!access.global && (!access.branchId || branchId !== access.branchId))) {
    throw new ForbiddenError('Holiday management is not permitted for this branch');
  }
}

router.get('/', async (req, res, next) => {
  try {
    const year = parse(yearSchema, req.query.year ?? new Date().getFullYear());
    const access = await scope(req);
    const rows = await prisma.holidays.findMany({
      where: {
        year, deleted_at: null,
        ...(!access.global ? { OR: [{ branch_id: null }, ...(access.branchId ? [{ branch_id: access.branchId }] : [])] } : {}),
      },
      orderBy: { date: 'asc' },
    });
    res.json({ success: true, data: rows.map(serialize) });
  } catch (error) { next(error); }
});

router.get('/employee-count', async (req, res, next) => {
  try {
    const access = await scope(req);
    const count = await prisma.employees.count({ where: {
      deleted_at: null,
      ...(access.global ? {} : access.branchId ? { branch_id: access.branchId } : { id: req.user?.employeeId || req.user?.id }),
    } });
    res.json({ success: true, data: { count } });
  } catch (error) { next(error); }
});

router.get('/types', async (_req, res, next) => {
  try {
    const rows = await prisma.holiday_types.findMany({ where: { deleted_at: null }, orderBy: { created_at: 'asc' } });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.post('/types/defaults', async (req, res, next) => {
  try {
    const access = await scope(req);
    if (!access.canManage) throw new ForbiddenError();
    await prisma.$transaction(defaultTypes.map((value) => prisma.holiday_types.upsert({
      where: { code: value.code },
      create: { ...value, is_default: true },
      update: { ...value, is_default: true, deleted_at: null },
    })));
    res.json({ success: true, data: { count: defaultTypes.length } });
  } catch (error) { next(error); }
});

router.post('/types', async (req, res, next) => {
  try {
    const value = parse(typeSchema, req.body);
    const access = await scope(req);
    if (!access.canManage) throw new ForbiddenError();
    const existing = await prisma.holiday_types.findUnique({ where: { code: value.code } });
    if (existing) throw new ValidationError('A holiday type with this code already exists');
    const row = await prisma.holiday_types.create({ data: { ...value, is_default: false } });
    res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.put('/types/:id', async (req, res, next) => {
  try {
    const id = parse(uuidSchema, req.params.id);
    const value = parse(typeSchema, req.body);
    const access = await scope(req);
    if (!access.canManage) throw new ForbiddenError();
    const existing = await prisma.holiday_types.findUnique({ where: { id } });
    if (!existing || existing.deleted_at) throw new NotFoundError('Holiday type not found');
    const row = await prisma.holiday_types.update({ where: { id }, data: value });
    res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/types/:id', async (req, res, next) => {
  try {
    const id = parse(uuidSchema, req.params.id);
    const access = await scope(req);
    if (!access.canManage) throw new ForbiddenError();
    const existing = await prisma.holiday_types.findUnique({ where: { id } });
    if (!existing || existing.deleted_at) throw new NotFoundError('Holiday type not found');
    await prisma.holiday_types.update({ where: { id }, data: { deleted_at: new Date() } });
    res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

router.put('/sync', async (req, res, next) => {
  try {
    const input = parse(z.object({
      year: yearSchema,
      branch_id: uuidSchema.nullable(),
      holidays: z.array(holidaySchema).min(1).max(80),
    }).strict(), req.body);
    const access = await scope(req);
    assertManage(access, input.branch_id);
    if (input.holidays.some((row) => row.year !== input.year || row.branch_id !== input.branch_id)) {
      throw new ValidationError('Holiday year and branch must match the sync request');
    }
    const dates = input.holidays.map((row) => row.date);
    if (new Set(dates).size !== dates.length) throw new ValidationError('Holiday dates must be unique');
    await prisma.$transaction(async (tx) => {
      for (const value of input.holidays) {
        const existing = await tx.holidays.findFirst({
          where: { date: new Date(value.date), branch_id: input.branch_id, deleted_at: null },
        });
        const data = { ...value, date: new Date(value.date), branch_id: input.branch_id };
        if (existing) await tx.holidays.update({ where: { id: existing.id }, data });
        else await tx.holidays.create({ data });
      }
    });
    res.json({ success: true, data: { count: input.holidays.length } });
  } catch (error) { next(error); }
});

router.post('/copy-year', async (req, res, next) => {
  try {
    const input = parse(z.object({ fromYear: yearSchema, toYear: yearSchema }).strict(), req.body);
    if (input.fromYear === input.toYear) throw new ValidationError('Target year must differ from source year');
    const access = await scope(req);
    if (!access.canManage) throw new ForbiddenError();
    const branchWhere = access.global ? {} : { branch_id: access.branchId };
    if (!access.global && !access.branchId) throw new ForbiddenError();
    const source = await prisma.holidays.findMany({
      where: { year: input.fromYear, deleted_at: null, ...branchWhere },
    });
    const targetDates = source.map((row) => `${input.toYear}-${row.date.toISOString().slice(5, 10)}`);
    if (targetDates.some((date) => Number.isNaN(new Date(date).getTime()) || new Date(date).toISOString().slice(0, 10) !== date)) {
      throw new ValidationError('A source holiday date is invalid in the target year');
    }
    const count = await prisma.$transaction(async (tx) => {
      let created = 0;
      for (let index = 0; index < source.length; index += 1) {
        const row = source[index];
        const date = new Date(targetDates[index]);
        const existing = await tx.holidays.findFirst({ where: { date, branch_id: row.branch_id, deleted_at: null } });
        if (existing) continue;
        await tx.holidays.create({ data: {
          date, year: input.toYear, name: row.name, local_name: row.local_name,
          is_paid: row.is_paid, branch_id: row.branch_id,
        } });
        created += 1;
      }
      return created;
    });
    res.json({ success: true, data: { count } });
  } catch (error) { next(error); }
});

router.delete('/year/:year', async (req, res, next) => {
  try {
    const year = parse(yearSchema, req.params.year);
    const access = await scope(req);
    if (!access.canManage || (!access.global && !access.branchId)) throw new ForbiddenError();
    const result = await prisma.holidays.updateMany({
      where: { year, deleted_at: null, ...(access.global ? {} : { branch_id: access.branchId }) },
      data: { deleted_at: new Date() },
    });
    res.json({ success: true, data: { count: result.count } });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const value = parse(holidaySchema, req.body);
    const access = await scope(req);
    assertManage(access, value.branch_id ?? null);
    const existing = await prisma.holidays.findFirst({
      where: { date: new Date(value.date), branch_id: value.branch_id ?? null, deleted_at: null },
    });
    if (existing) throw new ValidationError('A holiday already exists on this date for this branch');
    const row = await prisma.holidays.create({ data: { ...value, date: new Date(value.date), branch_id: value.branch_id ?? null } });
    res.status(201).json({ success: true, data: serialize(row) });
  } catch (error) { next(error); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parse(uuidSchema, req.params.id);
    const value = parse(holidaySchema, req.body);
    const access = await scope(req);
    const existing = await prisma.holidays.findUnique({ where: { id } });
    if (!existing || existing.deleted_at) throw new NotFoundError('Holiday not found');
    assertManage(access, existing.branch_id);
    assertManage(access, value.branch_id ?? null);
    const row = await prisma.holidays.update({ where: { id }, data: { ...value, date: new Date(value.date), branch_id: value.branch_id ?? null } });
    res.json({ success: true, data: serialize(row) });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parse(uuidSchema, req.params.id);
    const access = await scope(req);
    const existing = await prisma.holidays.findUnique({ where: { id } });
    if (!existing || existing.deleted_at) throw new NotFoundError('Holiday not found');
    assertManage(access, existing.branch_id);
    await prisma.holidays.update({ where: { id }, data: { deleted_at: new Date() } });
    res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const holidaysRoutes = router;
