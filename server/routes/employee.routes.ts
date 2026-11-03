import { Router } from 'express';
import { employeeController } from '../controllers/employee.controller.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { CreateEmployeeSchema } from '../validators/employee.validator.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { cacheResponse } from '../middleware/cache.middleware.js';
import { prisma } from '../config/database.js';
import { employeeMutationRoutes } from './employee-mutations.routes.js';
import { employeeFieldRoutes } from './employee-fields.routes.js';
import { employeeProfileController } from '../controllers/employee-profile.controller.js';
import { employeeRateItemRoutes } from './employee-rate-items.routes.js';
import { z } from 'zod';
import { assertRecordAccess, requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/http-error.js';

const router = Router();

router.use(authenticate);
router.use(employeeFieldRoutes);
router.use(employeeRateItemRoutes);
router.use(employeeMutationRoutes);

// Not cached: responses depend on the caller (cache keys are per branch, not per user).
router.get('/', employeeController.list);
router.get('/directory', employeeController.directory);
router.get('/me/profile-data', employeeProfileController.get);
router.get('/manager-names', employeeController.managerNames);
router.post('/import', validateBody(z.object({ employees: z.array(z.record(z.string(), z.unknown())).min(1).max(500) }).strict()), employeeController.importEmployees);
router.get('/:id/profile-relations', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const [employee, reports, employees, assignments, interviews, leaveRequests, payrollRecords] = await Promise.all([
      prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, first_name: true, last_name: true, role: true } }),
      prisma.employees.findMany({ where: { reports_to: id, deleted_at: null }, select: { id: true, first_name: true, last_name: true, role: true } }),
      prisma.employees.findMany({ where: { deleted_at: null }, select: { id: true, first_name: true, last_name: true, kh_name: true, role: true, position: true, department: true, branch_id: true, bu_full_name: true, code_bu: true, phone: true, biometric_user_id: true, employee_code: true, email: true, avatar_url: true, branches: { select: { id: true, name: true } } } }),
      prisma.user_role_assignments.findMany({ where: { deleted_at: null }, select: { id: true, user_id: true, email: true, display_name: true, role_id: true, app_roles: { select: { id: true, name: true, is_admin: true, branch_id: true } } } }),
      prisma.interviews.findMany({ where: { interviewer_id: id, deleted_at: null }, include: { candidates: { select: { full_name: true, job_postings: { select: { title: true } } } } }, orderBy: { scheduled_at: 'desc' } }),
      prisma.leave_requests.findMany({ where: { employee_id: id }, orderBy: { created_at: 'desc' }, take: 5 }),
      prisma.payroll_records.findMany({ where: { employee_id: id }, orderBy: { created_at: 'desc' }, take: 5 }),
    ]);
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    return res.json({ success: true, data: { manager: employee, reports, allEmployees: employees, assignments, interviews, leaveRequests, payrollRecords } });
  } catch (error) { next(error); }
});
router.get('/directory-metadata', cacheResponse(120), employeeController.directoryMetadata);
router.get('/assets/catalog', employeeController.assetCatalog);
router.get('/:id/assets', employeeController.assets);
router.get('/approval-options', async (req, res, next) => {
  try {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
      include: { app_roles: true }, orderBy: { updated_at: 'desc' },
    });
    const role = assignment?.app_roles;
    const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
    const branchId = role?.branch_id || req.user?.branchId;
    if (!global && !branchId) return res.json({ success: true, data: [] });
    const employees = await prisma.employees.findMany({
      where: { deleted_at: null, ...(global ? {} : { branch_id: branchId }) },
      select: { id: true, first_name: true, last_name: true, full_name: true, role: true, department: true, position: true, avatar_url: true, branch_id: true, site: true, bu_full_name: true },
      orderBy: { first_name: 'asc' },
    });
    return res.json({ success: true, data: employees });
  } catch (error) { next(error); }
});
router.get('/me', async (req, res, next) => {
  try {
    if (!req.user?.id) return res.json({ success: true, data: null });
    const syntheticEmail = req.user.email?.toLowerCase().endsWith('@phone.hrmsystem.local')
      ? req.user.email.toLowerCase() : null;
    const phoneDigits = syntheticEmail?.split('@')[0].replace(/\D/g, '') || '';
    const localPhone = phoneDigits.replace(/^855/, '0');
    const phoneTail = localPhone.replace(/^0+/, '');
    const phoneVariants = phoneTail ? [localPhone, phoneTail, `+855${phoneTail}`, `855${phoneTail}`] : [];
    const employee = await prisma.employees.findFirst({
      where: {
        deleted_at: null,
        ...(req.user.employeeId ? { id: req.user.employeeId } : { OR: [
          { id: req.user.id },
          ...(syntheticEmail ? [
            { email: { equals: syntheticEmail, mode: 'insensitive' as const } },
            { phone: { in: phoneVariants } },
          ] : []),
        ] }),
      },
      select: {
        id: true, first_name: true, last_name: true, display_name: true, full_name: true,
        gender: true, role: true, position: true, department: true, division: true, site: true,
        bu_full_name: true, code_bu: true, join_date: true, start_date: true,
        contract_type: true, contract_effective_date: true, nationality: true,
        annual_leave_days: true, avatar_url: true, status: true, deleted_at: true,
        branch_id: true, default_work_location_id: true, email: true, phone: true,
        payroll_structure: true, apply_day_in_month: true, apply_working_hours_per_day: true,
        hiring_info: true, working_hour: true, reports_to: true, line_manager: true,
        employee_code: true, biometric_user_id: true,
        branches: { select: {
          id: true, name: true, latitude: true, longitude: true, geofence_radius_m: true,
          work_start_time: true, work_end_time: true, status: true, deleted_at: true,
        } },
        work_locations: { select: {
          id: true, name: true, description: true, latitude: true, longitude: true,
          geofence_radius_m: true, work_start_time: true, work_end_time: true,
          break_start_time: true, break_end_time: true, is_four_punch_enabled: true,
        } },
      },
    });
    if (!employee) return res.json({ success: true, data: null });
    const date = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;
    const time = (value: Date | null) => value?.toISOString().slice(11, 19) ?? null;
    return res.json({ success: true, data: {
      ...employee,
      join_date: date(employee.join_date),
      start_date: date(employee.start_date),
      contract_effective_date: date(employee.contract_effective_date),
      head_of_department: null,
      head_of_department_id: null,
      leave_approval_condition: null,
      branches: employee.branches ? {
        ...employee.branches,
        latitude: employee.branches.latitude == null ? null : Number(employee.branches.latitude),
        longitude: employee.branches.longitude == null ? null : Number(employee.branches.longitude),
        work_start_time: time(employee.branches.work_start_time),
        work_end_time: time(employee.branches.work_end_time),
      } : null,
      work_locations: employee.work_locations ? {
        ...employee.work_locations,
        work_start_time: time(employee.work_locations.work_start_time),
        work_end_time: time(employee.work_locations.work_end_time),
        break_start_time: time(employee.work_locations.break_start_time),
        break_end_time: time(employee.work_locations.break_end_time),
      } : null,
    } });
  } catch (error) { next(error); }
});
router.get('/:id', employeeController.getById);
router.patch('/:id/status', validateBody(z.object({ status: z.enum(['active', 'inactive', 'suspended']) }).strict()), async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(req.params.id).success) throw new ValidationError('Invalid employee ID');
    const access = await requireModuleAccess(req, 'employees');
    await prisma.$transaction(async (tx) => {
      const employee = await tx.employees.findFirst({ where: { id: req.params.id, deleted_at: null }, select: { id: true, branch_id: true, status: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      const updated = await tx.employees.updateMany({
        where: { id: employee.id, branch_id: employee.branch_id, status: employee.status, deleted_at: null },
        data: { status: req.body.status },
      });
      if (updated.count !== 1) throw new ConflictError('Employee changed; refresh and try again');
      await tx.audit_logs.create({ data: {
        module: 'employees', action: 'updated', entity_type: 'employee', entity_id: employee.id,
        branch_id: employee.branch_id, actor_name: req.user?.email || req.user!.id,
        actor_role: req.user?.role || 'Staff', description: `Changed employee status from ${employee.status} to ${req.body.status}`,
      } });
    });
    return res.json({ success: true, data: { id: req.params.id, status: req.body.status } });
  } catch (error) { next(error); }
});
router.post('/', validateBody(CreateEmployeeSchema), employeeController.create);

export const employeeRoutes = router;
