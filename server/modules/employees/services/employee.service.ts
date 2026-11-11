import { EmployeeRepository, employeeRepository } from '../repositories/employee.repository.js';
import { CreateEmployeeDTO } from '../validators/employee.validator.js';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';
import { PageRequest } from '../../../types/pagination.types.js';
import { cacheService } from '../../../services/cache.service.js';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';

export class EmployeeService {
  async getProfileRelations(id: string) {
    const [employee, reports, employees, assignments, interviews, leaveRequests, payrollRecords] = await Promise.all([
      prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, reports_to: true } }),
      prisma.employees.findMany({ where: { reports_to: id, deleted_at: null }, select: { id: true, first_name: true, last_name: true, role: true } }),
      prisma.employees.findMany({ where: { deleted_at: null }, select: { id: true, first_name: true, last_name: true, kh_name: true, role: true, position: true, department: true, branch_id: true, bu_full_name: true, code_bu: true, phone: true, biometric_user_id: true, employee_code: true, email: true, avatar_url: true, branches: { select: { id: true, name: true } } } }),
      prisma.user_role_assignments.findMany({ where: { deleted_at: null }, select: { id: true, user_id: true, email: true, display_name: true, role_id: true, app_roles: { select: { id: true, name: true, is_admin: true, branch_id: true } } } }),
      prisma.interviews.findMany({ where: { interviewer_id: id, deleted_at: null }, include: { candidates: { select: { full_name: true, job_postings: { select: { title: true } } } } }, orderBy: { scheduled_at: 'desc' } }),
      prisma.leave_requests.findMany({ where: { employee_id: id }, orderBy: { created_at: 'desc' }, take: 5 }),
      prisma.payroll_records.findMany({ where: { employee_id: id }, orderBy: { created_at: 'desc' }, take: 5 }),
    ]);
    if (!employee) return null;
    const manager = employee.reports_to && employee.reports_to !== employee.id
      ? await prisma.employees.findFirst({
        where: { id: employee.reports_to, deleted_at: null },
        select: { id: true, first_name: true, last_name: true, kh_name: true, role: true },
      })
      : null;
    return { manager, reports, allEmployees: employees, assignments, interviews, leaveRequests, payrollRecords };
  }

  async getApprovalOptions(userId: string, email: string | undefined, userBranchId?: string | null) {
    const assignment = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] }, include: { app_roles: true }, orderBy: { updated_at: 'desc' } });
    const role = assignment?.app_roles;
    const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
    const branchId = role?.branch_id || userBranchId;
    if (!global && !branchId) return [];
    return prisma.employees.findMany({
      where: { deleted_at: null, ...(global ? {} : { branch_id: branchId }) },
      select: { id: true, first_name: true, last_name: true, full_name: true, role: true, department: true, position: true, avatar_url: true, branch_id: true, site: true, bu_full_name: true },
      orderBy: { first_name: 'asc' },
    });
  }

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
        bu_full_name: true, code_bu: true, join_date: true, start_date: true, contract_type: true, contract_effective_date: true, nationality: true,
        annual_leave_days: true, avatar_url: true, status: true, deleted_at: true, branch_id: true, default_work_location_id: true, email: true, phone: true,
        payroll_structure: true, apply_day_in_month: true, apply_working_hours_per_day: true, hiring_info: true, working_hour: true, reports_to: true, line_manager: true,
        employee_code: true, biometric_user_id: true,
        branches: { select: { id: true, name: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true, status: true, deleted_at: true } },
        work_locations: { select: { id: true, name: true, description: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true, break_start_time: true, break_end_time: true, is_four_punch_enabled: true } },
      },
    });
  }

  async updateStatus(id: string, status: 'active' | 'inactive' | 'suspended', access: ModuleAccess, actor: { name: string; role: string }) {
    return prisma.$transaction(async (tx) => {
      const employee = await tx.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true, status: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      const updated = await tx.employees.updateMany({ where: { id: employee.id, branch_id: employee.branch_id, status: employee.status, deleted_at: null }, data: { status } });
      if (updated.count !== 1) throw new ConflictError('Employee changed; refresh and try again');
      await tx.audit_logs.create({ data: { module: 'employees', action: 'updated', entity_type: 'employee', entity_id: employee.id, branch_id: employee.branch_id, actor_name: actor.name, actor_role: actor.role, description: `Changed employee status from ${employee.status} to ${status}` } });
    });
  }
  listAssetCatalog(branchId?: string | null) {
    return prisma.it_assets.findMany({
      where: { deleted_at: null, ...(branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : {}) },
      select: { id: true, name: true, asset_tag: true, type: true, category: true, status: true, serial_number: true, branch_id: true, branches: { select: { id: true, name: true } } },
      orderBy: { name: 'asc' },
    });
  }

  listEmployeeAssets(employeeId: string) {
    return prisma.it_assets.findMany({
      where: { employee_id: employeeId, deleted_at: null },
      select: { id: true, name: true, asset_tag: true, type: true, serial_number: true, status: true, created_at: true, description: true },
      orderBy: { created_at: 'desc' },
    }).then((rows) => rows.map(({ description, ...row }) => ({ ...row, remark: description })));
  }

  async importEmployees(rows: any[]) {
    return prisma.$transaction(async (tx) => {
      const inserted = [];
      for (const row of rows) inserted.push(await tx.employees.create({ data: row }));
      return inserted.map(({ id, full_name }) => ({ id, full_name }));
    });
  }
  constructor(private employeeRepo: EmployeeRepository = employeeRepository) {}

  async listEmployees(pageReq: PageRequest, search?: string) {
    const where: any = { deleted_at: null };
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

  async getDirectoryMetadata(emails: string[] = []) {
    const [roles, assignments] = await Promise.all([
      prisma.app_roles.findMany({ select: { id: true, name: true, color: true }, orderBy: { name: 'asc' } }),
      prisma.user_role_assignments.findMany({
        where: { deleted_at: null, ...(emails.length ? { email: { in: emails, mode: 'insensitive' } } : {}) },
        select: { email: true, user_id: true, app_roles: { select: { name: true, is_admin: true } } },
      }),
    ]);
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
        branches: { select: { id: true, name: true, location: true } },
        work_locations: { select: { id: true, name: true } },
      },
    });
    if (!employee || employee.deleted_at) {
      throw new NotFoundError('Employee not found');
    }
    return employee;
  }

  async createEmployee(dto: CreateEmployeeDTO) {
    const employeeCode = typeof (dto.employee_code ?? dto.employeeCode) === 'string'
      ? String(dto.employee_code ?? dto.employeeCode).trim() || null
      : null;
    const firstName = String(dto.first_name ?? dto.firstName);
    const lastName = String(dto.last_name ?? dto.lastName);
    const email = typeof dto.email === 'string' && dto.email.trim() ? dto.email.trim().toLowerCase() : null;
    const phone = typeof dto.phone === 'string' && dto.phone.trim() ? dto.phone.trim() : null;

    if (employeeCode) {
      const existing = await this.employeeRepo.findByCode(employeeCode);
      if (existing) {
        throw new ConflictError(`Employee with code ${employeeCode} already exists`);
      }
    }

    if (email) {
      const emailMatch = await this.employeeRepo.findByEmail(email);
      if (emailMatch) {
        throw new ConflictError(`Employee with email ${email} already exists`);
      }
    }

    // Persist the fields owned by the HR employee form. Do not pass UI-only
    // fields (department_id, working_shift_id, or the normalized aliases) to Prisma.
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
      'default_work_location_id', 'biometric_user_id',
    ] as const;
    const employeeData: Record<string, unknown> = {
      employee_code: employeeCode,
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      role: dto.role || 'Staff',
      branch_id: dto.branch_id ?? dto.branchId ?? null,
      telegram_username: dto.telegram_username ?? dto.telegramUsername ?? null,
      telegram_chat_id: dto.telegram_chat_id ?? dto.telegramChatId ?? null,
    };
    const scheduleTemplateId = dto.schedule_template_id || null;
    const dateColumns = new Set(['date_of_birth', 'start_date', 'join_date', 'fdc_end_date', 'contract_effective_date', 'contract_end_date']);
    for (const column of employeeColumns) {
      const value = dto[column];
      if (value === undefined) continue;
      if (dateColumns.has(column) && typeof value === 'string' && value) {
        employeeData[column] = new Date(`${value}T00:00:00.000Z`);
      } else {
        employeeData[column] = value;
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      let configuredTemplates: any[] | null = null;
      if (scheduleTemplateId) {
        const setting = await tx.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
        try {
          const parsed = setting?.value ? JSON.parse(setting.value) : [];
          if (Array.isArray(parsed)) configuredTemplates = parsed;
        } catch { /* Fall back to legacy database templates below. */ }
        const selected = configuredTemplates?.find((template) => template?.id === scheduleTemplateId && template?.status !== 'Disabled');
        if (!selected && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(scheduleTemplateId)) {
          const template = await tx.schedule_templates.findFirst({ where: { id: scheduleTemplateId, deleted_at: null, status: { not: 'Disabled' } }, select: { id: true } });
          if (!template) throw new NotFoundError('Working schedule not found');
        } else if (!selected) {
          throw new NotFoundError('Working schedule not found');
        }
      }
      const employee = await tx.employees.create({ data: employeeData as any });
      if (scheduleTemplateId) {
        const selected = configuredTemplates?.find((template) => template?.id === scheduleTemplateId);
        if (selected && configuredTemplates) {
          const employeeIds: string[] = Array.isArray(selected.assigned_employee_ids) ? selected.assigned_employee_ids : [];
          selected.assigned_employee_ids = [...new Set([...employeeIds, employee.id])];
          selected.total_employee = selected.assigned_employee_ids.length;
          await tx.system_settings.update({ where: { key: 'schedule_templates' }, data: { value: JSON.stringify(configuredTemplates), updated_at: new Date() } });
        } else {
          await tx.schedule_template_assignments.create({ data: { template_id: scheduleTemplateId, employee_id: employee.id } });
        }
      }
      return employee;
    });

    // Invalidate cached employee lists
    cacheService.invalidatePrefix('http:');

    return created;
  }
}

export const employeeService = new EmployeeService();
