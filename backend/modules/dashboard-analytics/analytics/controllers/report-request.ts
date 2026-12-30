/** What every shared-layout report endpoint does: validate filters, scope the branch, and serve exports. */
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { getCambodiaDateStr } from '../../../../utils/time.js';

const MAX_DAYS = 366;

export const baseQueryShape = {
  from: z.iso.date(), to: z.iso.date(),
  branchId: z.uuid().optional(),
  department: z.string().trim().max(200).optional(),
  search: z.string().trim().max(100).optional(),
  direction: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  /** Asking for an export returns every row. */
  export: z.enum(['print', 'pdf', 'excel']).optional(),
};

type BaseQuery = z.infer<z.ZodObject<typeof baseQueryShape>>;

export async function filterOptions(companyId: string | null) {
  const [branches, departments] = await Promise.all([
    prisma.branches.findMany({ where: { deleted_at: null, ...(companyId ? { id: companyId } : {}) }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.employees.findMany({
      where: { deleted_at: null, ...(companyId ? { branch_id: companyId } : {}) },
      distinct: ['department'], select: { department: true }, orderBy: { department: 'asc' },
    }),
  ]);
  return { branches, departments: departments.flatMap((row) => row.department ? [row.department] : []) };
}

async function exportDetails(req: Request, branchId: string | null, format: string, report: string, query: BaseQuery) {
  const [branch, employee] = await Promise.all([
    prisma.branches.findFirst({ where: branchId ? { id: branchId } : { deleted_at: null }, select: { name: true, company_name: true }, orderBy: { created_at: 'asc' } }),
    req.user?.employeeId
      ? prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { first_name: true, last_name: true } })
      : null,
  ]);
  const printedBy = (employee && `${employee.last_name} ${employee.first_name}`.trim()) || req.user?.email || 'Unknown';
  // Downloads are recorded; printing a page already on screen is not a download.
  if (format !== 'print') {
    await prisma.audit_logs.create({
      data: {
        module: 'reports', action: 'processed', entity_type: 'report', actor_name: printedBy, actor_role: req.user?.role ?? null,
        description: `Downloaded ${report} as ${format} for ${query.from} to ${query.to}`, branch_id: branchId,
      },
    });
  }
  return { company: branch?.company_name || branch?.name || 'Samaki', branch: branchId ? branch?.name ?? '' : '', printedBy };
}

export function reportHandler<Query extends BaseQuery>(
  report: string,
  schema: z.ZodType<Query>,
  run: (query: Query & { branchId: string | null; today: string; all: boolean }) => Promise<object>,
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.safeParse(req.query);
      if (!parsed.success) throw new ValidationError('Invalid report filters', z.flattenError(parsed.error));
      const query = parsed.data;
      if (query.from > query.to) throw new ValidationError('from must not be after to');
      if ((Date.parse(query.to) - Date.parse(query.from)) / 86_400_000 >= MAX_DAYS) throw new ValidationError('Choose a period of one year or less');
      const access = await requireModuleAccess(req, 'reports');
      if (!access.global && query.branchId && query.branchId !== access.branchId) {
        throw new ForbiddenError('You can only report on your own branch');
      }
      const branchId = access.global ? query.branchId ?? null : access.branchId;
      const [data, options] = await Promise.all([
        run({ ...query, branchId, today: getCambodiaDateStr(), all: Boolean(query.export) }),
        filterOptions(access.global ? null : access.branchId),
      ]);
      const meta = query.export ? await exportDetails(req, branchId, query.export, report, query) : undefined;
      return res.json({ success: true, data: { ...data, options, export: meta } });
    } catch (error) { next(error); }
  };
}
