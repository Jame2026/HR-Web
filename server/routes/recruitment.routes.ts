import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { candidateRoutes } from './candidate.routes.js';
import { recruitmentJobRoutes } from './recruitment-job.routes.js';
import { hiringRequestRoutes } from './hiring-request.routes.js';
import { offerLetterRoutes } from './offer-letter.routes.js';
import { employmentContractRoutes } from './employment-contract.routes.js';
import { hireDataController } from '../controllers/hire-data.controller.js';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/http-error.js';

const router = Router();
router.use(authenticate);
router.use(candidateRoutes);
router.use(recruitmentJobRoutes);
router.use('/hiring-requests', hiringRequestRoutes);
router.use('/offers', offerLetterRoutes);
router.use('/contracts', employmentContractRoutes);

router.get('/hire-data', hireDataController.get);

const uuidSchema = z.string().uuid();
const templateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  department: z.string().trim().min(1).max(200).default('General'),
  business_unit: z.string().trim().max(200).nullable().optional(),
  job_summary: z.string().max(20000).default(''),
  responsibilities: z.string().max(20000).default(''),
  requirements: z.string().max(20000).default(''),
  qualifications: z.string().max(20000).default(''),
  reporting_line: z.string().trim().max(500).nullable().optional(),
}).strict();

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError('Invalid job description template', result.error.flatten());
  return result.data;
}

async function actor(req: Parameters<typeof authenticate>[0]) {
  if (!req.user?.id) throw new UnauthorizedError();
  const [assignment, employee] = await Promise.all([
    prisma.user_role_assignments.findFirst({
      where: {
        deleted_at: null,
        OR: [
          { user_id: req.user.id },
          ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
        ],
      },
      select: { app_roles: { select: { is_admin: true, allowed_modules: true } } },
      orderBy: { updated_at: 'desc' },
    }),
    req.user.employeeId
      ? prisma.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null }, select: { display_name: true, full_name: true, first_name: true, last_name: true } })
      : null,
  ]);
  const role = assignment?.app_roles;
  const name = employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim();
  return {
    name: name || req.user.email || null,
    canManage: Boolean(role && (role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('hire'))),
  };
}

function rethrowUnique(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new ConflictError('A template with this title and department already exists');
  }
  throw error;
}

// Templates carry no personal data; any signed-in user may read them and save one
// from the hiring request form. Editing and deleting the library requires recruitment access.
router.get('/jd-templates', async (_req, res, next) => {
  try {
    const rows = await prisma.job_description_templates.findMany({ orderBy: { title: 'asc' } });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.post('/jd-templates', async (req, res, next) => {
  try {
    const input = parse(templateSchema, req.body);
    const { name } = await actor(req);
    const row = await prisma.job_description_templates
      .create({ data: { ...input, created_by_name: name, version: 1 } })
      .catch(rethrowUnique);
    res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.patch('/jd-templates/:id', async (req, res, next) => {
  try {
    const id = parse(uuidSchema, req.params.id);
    const input = parse(templateSchema, req.body);
    if (!(await actor(req)).canManage) throw new ForbiddenError('Recruitment access is required to edit templates');
    const existing = await prisma.job_description_templates.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundError('Template not found');
    const row = await prisma.job_description_templates
      .update({ where: { id }, data: { ...input, updated_at: new Date() } })
      .catch(rethrowUnique);
    res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/jd-templates/:id', async (req, res, next) => {
  try {
    const id = parse(uuidSchema, req.params.id);
    if (!(await actor(req)).canManage) throw new ForbiddenError('Recruitment access is required to delete templates');
    const existing = await prisma.job_description_templates.findUnique({
      where: { id }, select: { id: true, _count: { select: { hiring_requests: true } } },
    });
    if (!existing) throw new NotFoundError('Template not found');
    if (existing._count.hiring_requests > 0) throw new ConflictError('Template is used by hiring requests and cannot be deleted');
    await prisma.job_description_templates.delete({ where: { id } });
    res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const recruitmentRoutes = router;
