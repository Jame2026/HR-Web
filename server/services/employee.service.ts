import { EmployeeRepository, employeeRepository } from '../models/employee.repository.js';
import { CreateEmployeeDTO } from '../validators/employee.validator.js';
import { ConflictError, NotFoundError } from '../utils/http-error.js';
import { PageRequest } from '../types/pagination.types.js';
import { cacheService } from './cache.service.js';
import { prisma } from '../config/database.js';

export class EmployeeService {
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
    const existing = await this.employeeRepo.findByCode(dto.employeeCode);
    if (existing) {
      throw new ConflictError(`Employee with code ${dto.employeeCode} already exists`);
    }

    if (dto.email) {
      const emailMatch = await this.employeeRepo.findByEmail(dto.email);
      if (emailMatch) {
        throw new ConflictError(`Employee with email ${dto.email} already exists`);
      }
    }

    const created = await this.employeeRepo.create({
      employee_code: dto.employeeCode,
      first_name: dto.firstName,
      last_name: dto.lastName,
      email: dto.email,
      phone: dto.phone,
      role: dto.role,
      branch_id: dto.branchId,
      department_id: dto.departmentId,
    } as any);

    // Invalidate cached employee lists
    cacheService.invalidatePrefix('http:');

    return created;
  }
}

export const employeeService = new EmployeeService();
