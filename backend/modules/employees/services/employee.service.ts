import type { Prisma } from '@prisma/client';
import { listAssetCatalog, listEmployeeAssets } from './employee-assets.service.js';
import { getProfileRelations, getApprovalOptions, relatedEmployeeIds } from './employee-profile-queries.js';
import { EmployeeRepository, employeeRepository } from '../repositories/employee.repository.js';
import { CreateEmployeeSchema, type CreateEmployeeDTO } from '../validators/employee.validator.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { PageRequest } from '../../../types/pagination.types.js';
import { closeOpenExits, hasExitStatus } from '../../../services/employee-exit-status.js';
import { cacheService } from '../../../services/cache.service.js';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { applyEmployeeTemplate } from '../../attendance/services/schedule-template-assignments.service.js';
import { loadCompanyMembership } from '../../auth/services/account-access.js';

export class EmployeeService {
  getProfileRelations = getProfileRelations;
  relatedEmployeeIds = relatedEmployeeIds;
  getApprovalOptions = getApprovalOptions;

  async findCurrentEmployee(user: { id: string; employeeId?: string | null; email?: string | null }) {
    const syntheticEmail = user.email?.toLowerCase().endsWith('@phone.hrmsystem.local') ? user.email.toLowerCase() : null;
    const phoneDigits = syntheticEmail?.split('@')[0].replace(/\D/g, '') || '';
    const localPhone = phoneDigits.replace(/^855/, '0');
    const phoneTail = localPhone.replace(/^0+/, '');
    const phoneVariants = phoneTail ? [localPhone, phoneTail, `+855${phoneTail}`, `855${phoneTail}`] : [];
    return prisma.employees.findFirst({
      where: { deleted_at: null, ...(user.employeeId ? { id: user.employeeId } : { OR: [
        { id: user.id }, ...(syntheticEmail ? [{ email: { equals: syntheticEmail, mode: 'insensitive' as const } }, { phone: { in: phoneVariants } }] : []),
      ] }) },
      select: {
        id: true, first_name: true, last_name: true, display_name: true, full_name: true, gender: true, role: true, position: true, department: true, division: true, site: true,
        bu_full_name: true, code_bu: true, join_date: true, start_date: true, contract_type: true, employee_level: true, hiring_status: true, al_confirmed_at: true, contract_effective_date: true, nationality: true, annual_leave_days: true, avatar_url: true, status: true, deleted_at: true, branch_id: true, default_work_location_id: true, email: true, phone: true,
        payroll_structure: true, apply_day_in_month: true, apply_working_hours_per_day: true, hiring_info: true, working_hour: true, reports_to: true, line_manager: true,
        employee_code: true, biometric_user_id: true, employment_type: true, head_of_department: true,
        branches: { select: { id: true, name: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true, status: true, deleted_at: true } },
        work_locations: { select: { id: true, name: true, description: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true, break_start_time: true, break_end_time: true, is_four_punch_enabled: true } },
      },
    });
  }

  async updateStatus(id: string, status: string, access: ModuleAccess, actor: { name: string; role: string }) {
    await prisma.$transaction(async (tx) => {
      const employee = await tx.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true, status: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      const updated = await tx.employees.updateMany({ where: { id: employee.id, branch_id: employee.branch_id, status: employee.status, deleted_at: null }, data: { status } });
      if (updated.count !== 1) throw new ConflictError('Employee changed; refresh and try again');
      const closedExits = hasExitStatus(status) ? 0 : await closeOpenExits(tx, employee.id);
      const exitNote = closedExits ? `; closed ${closedExits} exit record(s)` : '';
      await tx.audit_logs.create({ data: { module: 'employees', action: 'updated', entity_type: 'employee', entity_id: employee.id, branch_id: employee.branch_id, actor_name: actor.name, actor_role: actor.role, description: `Changed employee status from ${employee.status} to ${status}${exitNote}` } });
    });
    cacheService.invalidatePrefix('http:');
  }
  listAssetCatalog = listAssetCatalog;
  listEmployeeAssets = listEmployeeAssets;

  async importEmployees(rows: any[]) {
    const prepared = rows.map((row, index) => {
      const result = CreateEmployeeSchema.safeParse(row);
      if (!result.success) throw new ValidationError(`Invalid employee import row ${index + 1}`);
      const dto = result.data;
      return {
        ...mapEmployeeFormFields(dto), employee_code: dto.employeeCode ?? null,
        first_name: dto.firstName, last_name: dto.lastName, email: dto.email ?? null, phone: dto.phone ?? null,
        role: dto.role || 'Staff', branch_id: dto.branchId ?? null,
        telegram_username: dto.telegramUsername ?? null, telegram_chat_id: dto.telegramChatId ?? null,
      };
    });
    const imported = await prisma.$transaction(async (tx) => {
      const inserted = [];
      for (const row of prepared) {
        const conditions = [
          ...(row.employee_code ? [{ employee_code: { equals: row.employee_code, mode: 'insensitive' as const } }] : []),
          ...(row.email ? [{ email: { equals: row.email, mode: 'insensitive' as const } }] : []),
          ...(row.phone ? [{ phone: row.phone }] : []),
        ];
        if (conditions.length && await tx.employees.findFirst({ where: { OR: conditions }, select: { id: true } })) { // NOSONAR
          throw new ConflictError('Employee ID, email or phone already exists. Import accepts new employees only.');
        }
        inserted.push(await tx.employees.create({ data: row as any })); // NOSONAR
      }
      return inserted.map(({ id, full_name }) => ({ id, full_name }));
    }, { isolationLevel: 'Serializable' });
    cacheService.invalidatePrefix('http:');
    return imported;
  }
  constructor(private readonly employeeRepo: EmployeeRepository = employeeRepository) {}

  async listEmployees(pageReq: PageRequest, search?: string, branchId?: string | null) {
    const where: any = { deleted_at: null, ...(branchId ? { branch_id: branchId } : {}) };
    if (search) {
      where.OR = [
        { first_name: { contains: search, mode: 'insensitive' } },
        { last_name: { contains: search, mode: 'insensitive' } },
        { employee_code: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.employeeRepo.findPaginated(pageReq, where, { created_at: 'desc' } as any);
  }

  async listDirectory(search?: string, branchId?: string, employeeCode?: string, includeDeleted = false) {
    const where: any = { ...(includeDeleted ? {} : { deleted_at: null }), ...(branchId ? { branch_id: branchId } : {}) };
    if (employeeCode) where.employee_code = employeeCode;
    if (search?.trim()) {
      const terms = search.trim().slice(0, 200).split(/\s+/).filter(Boolean).slice(0, 8);
      where.AND = terms.map((term) => {
        const digits = /^\d+$/.test(term);
        const padded = digits ? term.padStart(3, '0') : term;
        return { OR: digits
          ? [
              { biometric_user_id: { contains: term, mode: 'insensitive' as const } },
              { biometric_user_id: { equals: padded, mode: 'insensitive' as const } },
              { employee_code: { contains: term, mode: 'insensitive' as const } },
              { phone: { contains: term, mode: 'insensitive' as const } },
              { nssf_number: { contains: term, mode: 'insensitive' as const } },
            ]
          : [
              { first_name: { contains: term, mode: 'insensitive' as const } },
              { last_name: { contains: term, mode: 'insensitive' as const } },
              { kh_name: { contains: term, mode: 'insensitive' as const } },
              { role: { contains: term, mode: 'insensitive' as const } },
              { department: { contains: term, mode: 'insensitive' as const } },
              { division: { contains: term, mode: 'insensitive' as const } },
              { biometric_user_id: { contains: term, mode: 'insensitive' as const } },
              { employee_code: { contains: term, mode: 'insensitive' as const } },
              { email: { contains: term, mode: 'insensitive' as const } },
              { phone: { contains: term, mode: 'insensitive' as const } },
            ] };
      });
    }
    return prisma.employees.findMany({
      where,
      orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
      ...(search?.trim() ? { take: 40 } : {}),
      include: {
        branches: { select: { id: true, name: true } },
        work_locations: { select: { id: true, name: true } },
      },
    });
  }

  async getManagerNames(ids: string[]) {
    return prisma.employees.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: { id: true, first_name: true, last_name: true, full_name: true, branch_id: true },
    });
  }

  /** companyId: undefined = every company; null = no company, so no account data. */
  async getDirectoryMetadata(emails: string[] = [], includeAssignments = true, companyId?: string | null) {
    const isMember = companyId ? await loadCompanyMembership(companyId) : null;
    const [roles, everyAssignment] = await Promise.all([
      prisma.app_roles.findMany({
        ...(companyId === undefined ? {} : { where: { OR: [{ branch_id: companyId }, { branch_id: null }] } }),
        select: { id: true, name: true, color: true }, orderBy: { name: 'asc' },
      }),
      !includeAssignments || companyId === null ? [] : prisma.user_role_assignments.findMany({
        where: { deleted_at: null, ...(emails.length ? { email: { in: emails, mode: 'insensitive' } } : {}) },
        select: { email: true, user_id: true, app_roles: { select: { name: true, is_admin: true, branch_id: true } } },
      }),
    ]);
    const assignments = isMember
      ? everyAssignment.filter((row) => isMember({ email: row.email, userId: row.user_id, roleBranchId: row.app_roles?.branch_id }))
      : everyAssignment;
    const managerEmails = assignments.filter((row) => /manager/i.test(row.app_roles?.name || '') && row.email)
      .map((row) => row.email.toLowerCase());
    const accountStatus = Object.fromEntries(assignments.filter((row) => row.email).map((row) => [
      row.email.toLowerCase(), { invited: true, hasAccount: Boolean(row.user_id) },
    ]));
    const assignmentRoles = Object.fromEntries(assignments.filter((row) => row.email && row.app_roles).map((row) => [
      row.email.toLowerCase(), { name: row.app_roles!.name, is_admin: row.app_roles!.is_admin },
    ]));
    return { roles, managerEmails, accountStatus, assignmentRoles };
  }

  async getEmployeeById(id: string) {
    const employee = await prisma.employees.findFirst({
      where: { id },
      include: {
        branches: { select: { id: true, name: true, location: true, latitude: true, longitude: true, geofence_radius_m: true } },
        work_locations: { select: { id: true, name: true, latitude: true, longitude: true, geofence_radius_m: true } },
      },
    });
    if (!employee || employee.deleted_at) {
      throw new NotFoundError('Employee not found');
    }
    return employee;
  }

  async createEmployee(dto: CreateEmployeeDTO) {
    const employeeCodeSnake = typeof dto.employee_code === 'string' ? dto.employee_code : null;
    const employeeCodeCamel = typeof dto.employeeCode === 'string' ? dto.employeeCode : null;
    const employeeCode = (employeeCodeSnake ?? employeeCodeCamel)?.trim() || null;
    const firstName = typeof dto.first_name === 'string' ? dto.first_name : dto.firstName;
    const lastName = typeof dto.last_name === 'string' ? dto.last_name : dto.lastName;
    const email = typeof dto.email === 'string' && dto.email.trim() ? dto.email.trim().toLowerCase() : null;
    const phone = typeof dto.phone === 'string' && dto.phone.trim() ? dto.phone.trim() : null;

    await this.assertUniqueEmployee(employeeCode, email);

    const employeeData: Record<string, unknown> = {
      employee_code: employeeCode,
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      role: dto.role || 'Staff',
      branch_id: dto.branchId ?? null,
      telegram_username: dto.telegram_username ?? dto.telegramUsername ?? null,
      telegram_chat_id: dto.telegram_chat_id ?? dto.telegramChatId ?? null,
      ...mapEmployeeFormFields(dto),
    };
    const scheduleTemplateId = dto.schedule_template_id || null;

    const created = await prisma.$transaction(async (tx) => {
      const employee = await tx.employees.create({ data: employeeData as any });
      if (scheduleTemplateId) {
        await assertTemplateAssignable(tx, scheduleTemplateId);
        await applyEmployeeTemplate(tx, employee.id, scheduleTemplateId);
      }
      return employee;
    });

    cacheService.invalidatePrefix('http:');

    return created;
  }

  private async assertUniqueEmployee(employeeCode: string | null, email: string | null) {
    if (employeeCode && await this.employeeRepo.findByCode(employeeCode)) {
      throw new ConflictError(`Employee with code ${employeeCode} already exists`);
    }
    if (email && await this.employeeRepo.findByEmail(email)) {
      throw new ConflictError(`Employee with email ${email} already exists`);
    }
  }
}

function mapEmployeeFormFields(dto: CreateEmployeeDTO) {
  const employeeColumns = [
    'title', 'display_name', 'foreign_name', 'full_name', 'kh_name', 'gender', 'date_of_birth',
    'marital_status', 'nationality', 'is_resident', 'fringe_benefit', 'blood_group', 'religion',
    'employee_tax_number', 'national_id_number', 'bank_accounts', 'identifications',
    'permanent_address', 'permanent_city', 'permanent_province', 'permanent_postal_code',
    'permanent_country', 'same_as_present_address', 'home_phone', 'office_phone',
    'emergency_contacts', 'family_members', 'education_history', 'training_history',
    'employment_history', 'achievement_history', 'personal_attachments', 'code_bu', 'bu_full_name',
    'handle_bu', 'division', 'department', 'position', 'site', 'working_location', 'working_hour',
    'total_working_days', 'employment_type', 'employee_level', 'start_date', 'join_date', 'line_manager',
    'reports_to', 'head_of_department', 'head_of_department_id', 'leave_approval_condition',
    'contract_type', 'fdc_end_date', 'contract_effective_date', 'contract_end_date', 'contract_rate',
    'contract_rate_currency', 'contract_rate_frequency', 'contract_rate_after',
    'contract_rate_after_currency', 'contract_rate_after_frequency', 'contract_remark', 'hiring_status',
    'status', 'basic_salary', 'tax_method', 'allowance', 'bank_account_number', 'bank_name',
    'nssf_number', 'register_nssf', 'hiring_info', 'payroll_structure', 'apply_day_in_month',
    'apply_working_hours_per_day', 'tax_salary', 'tax_salary_currency', 'tax_salary_frequency',
    'rate_items', 'payroll_attachments', 'asset_bookings', 'asset_attachments', 'current_address',
    'emergency_contact_name', 'emergency_phone_number', 'avatar_url', 'documents',
    'default_work_location_id', 'biometric_user_id', 'annual_leave_days',
  ] as const;
  const dateColumns = new Set(['date_of_birth', 'start_date', 'join_date', 'fdc_end_date', 'contract_effective_date', 'contract_end_date']);
  const fields: Record<string, unknown> = {};
  for (const column of employeeColumns) {
    const value = dto[column];
    if (value === undefined) continue;
    if (column === 'annual_leave_days' && value === null) continue;
    if (dateColumns.has(column) && typeof value === 'string' && value) {
      fields[column] = new Date(`${value}T00:00:00.000Z`);
    } else {
      fields[column] = value;
    }
  }
  return fields;
}

async function assertTemplateAssignable(tx: Prisma.TransactionClient, scheduleTemplateId: string) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(scheduleTemplateId);
  const setting = await tx.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
  let configured: any[] = [];
  try {
    const parsed = setting?.value ? JSON.parse(setting.value) : [];
    if (Array.isArray(parsed)) configured = parsed;
  } catch { /* Fall back to the relational templates below. */ }
  const selected = configured.find((template) => template?.id === scheduleTemplateId);
  if (selected) {
    if (selected.status === 'Disabled') throw new NotFoundError('Working schedule not found');
    return;
  }
  if (!isUuid) throw new NotFoundError('Working schedule not found');
  const template = await tx.schedule_templates.findFirst({ where: { id: scheduleTemplateId, deleted_at: null, status: { not: 'Disabled' } }, select: { id: true } });
  if (!template) throw new NotFoundError('Working schedule not found');
}

export const employeeService = new EmployeeService();
