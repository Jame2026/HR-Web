import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { assertRecordAccess, employeeScopeWhere, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { offlineMinutes } from './clock-locations.js';

export class TerminalService {
  async dashboard(access: ModuleAccess) {
    const scoped = access.global ? {} : { branch_id: access.branchId };
    const [devices, locations, employees, branches, allCommands] = await Promise.all([
      prisma.biometric_devices.findMany({ where: scoped, include: { branches: { select: { id: true, name: true } }, work_locations: { select: { id: true, name: true } } }, orderBy: { created_at: 'desc' } }),
      prisma.work_locations.findMany({ where: { deleted_at: null, ...(access.global ? {} : { branch_id: access.branchId! }) }, include: { branches: { select: { id: true, name: true } } }, orderBy: { name: 'asc' } }),
      prisma.employees.findMany({
        where: { deleted_at: null, status: { in: ['active', 'onboarding', 'probation'] }, ...scoped },
        select: { id: true, first_name: true, last_name: true, employee_code: true, email: true, avatar_url: true, branch_id: true, default_work_location_id: true, biometric_user_id: true, status: true, department: true, position: true, site: true, working_location: true, branches: { select: { id: true, name: true } }, work_locations: { select: { id: true, name: true } } },
        orderBy: { first_name: 'asc' },
      }),
      prisma.branches.findMany({ where: { deleted_at: null, ...(access.global ? {} : { id: access.branchId! }) }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      prisma.biometric_device_commands.findMany({ orderBy: { created_at: 'desc' }, take: 50 }),
    ]);
    const serials = new Set(devices.map((device) => device.device_serial));
    const commands = access.global ? allCommands : allCommands.filter((command) => serials.has(command.device_serial));
    const enrichedLocations = locations.map((location) => ({
      ...location,
      device_count: devices.filter((device) => device.work_location_id === location.id).length,
      employee_count: employees.filter((employee) => employee.default_work_location_id === location.id || employee.site?.toLowerCase() === location.name.toLowerCase()).length,
    }));
    return { devices, locations: enrichedLocations, employees, branches, commands: commands.map((command) => ({ ...command, id: command.id.toString() })) };
  }
  /** A device outside the caller's BU is refused. */
  private async ownDevice(id: string, access: ModuleAccess) {
    const device = await prisma.biometric_devices.findUnique({ where: { id } });
    if (!device) throw new NotFoundError('Terminal not found');
    assertRecordAccess(access, { branchId: device.branch_id }, { allowOwn: false });
    return device;
  }

  createDevice(data: Record<string, unknown>, access: ModuleAccess) {
    assertRecordAccess(access, { branchId: data.branch_id as string | null }, { allowOwn: false });
    return prisma.biometric_devices.create({ data: data as never });
  }

  async updateDevice(id: string, data: Record<string, unknown>, access: ModuleAccess) {
    await this.ownDevice(id, access);
    if (data.branch_id !== undefined) assertRecordAccess(access, { branchId: data.branch_id as string | null }, { allowOwn: false });
    return prisma.biometric_devices.update({ where: { id }, data: data as never });
  }

  async deleteDevice(id: string, access: ModuleAccess) {
    await this.ownDevice(id, access);
    return prisma.biometric_devices.delete({ where: { id } });
  }

  /** Devices push to the server, so "online" means heard from recently. Asking must not count as hearing. */
  async pingDevice(id: string, access: ModuleAccess) {
    const device = await this.ownDevice(id, access);
    const limit = (await offlineMinutes()) * 60_000;
    return { device, online: Boolean(device.last_sync_at && Date.now() - device.last_sync_at.getTime() <= limit) };
  }

  async syncEmployees(deviceId: string, employeeIds: string[], access: ModuleAccess) {
    const device = await this.ownDevice(deviceId, access);
    const where = {
      deleted_at: null,
      status: { in: ['active', 'onboarding', 'probation'] },
      ...(employeeIds.length ? { id: { in: employeeIds } } : { branch_id: device.branch_id }),
      ...(device.work_location_id ? { default_work_location_id: device.work_location_id } : {}),
      ...(access.global ? {} : { AND: [{ branch_id: access.branchId }] }),
    };
    const employees = await prisma.employees.findMany({ where, select: { id: true, first_name: true, last_name: true, biometric_user_id: true } });
    if (!employees.length) throw new NotFoundError('No active employees were found for this device');
    let maxPin = employees.reduce((max, employee) => Math.max(max, Number(employee.biometric_user_id) || 0), 0);
    const commands = await Promise.all(employees.map(async (employee) => {
      let pin = employee.biometric_user_id;
      if (!pin || !/^\d{1,14}$/.test(pin)) {
        pin = String(++maxPin);
        await prisma.employees.update({ where: { id: employee.id }, data: { biometric_user_id: pin } });
      }
      const name = `${employee.last_name || ''} ${employee.first_name || ''}`.trim().replace(/[\t\r\n]/g, ' ').slice(0, 24);
      return { device_serial: device.device_serial, command: `DATA UPDATE USERINFO PIN=${pin}\tName=${name}\tPri=0\tPasswd=\tCard=\tGrp=1`, status: 'pending' };
    }));
    await prisma.$transaction([
      prisma.biometric_device_commands.createMany({ data: commands }),
      prisma.biometric_devices.update({ where: { id: device.id }, data: { user_count: employees.length } }),
    ]);
    return { queued: commands.length };
  }

  async queueCommands(commands: Array<{ device_serial: string; command: string }>, access: ModuleAccess) {
    if (!access.global) {
      const serials = [...new Set(commands.map((command) => command.device_serial))];
      const owned = await prisma.biometric_devices.count({ where: { device_serial: { in: serials }, branch_id: access.branchId } });
      if (owned !== serials.length) throw new NotFoundError('Terminal not found');
    }
    return prisma.biometric_device_commands.createMany({ data: commands.map((command) => ({ ...command, status: 'pending' })) });
  }

  async deviceIdentifications(access: ModuleAccess) {
    const rows = await prisma.terminal_device_identifications.findMany({
      where: { employees: { is: employeeScopeWhere(access) } },
      include: { employees: { select: {
        id: true, first_name: true, last_name: true, email: true, employee_code: true,
        department: true, site: true, branch_id: true,
        branches: { select: { id: true, name: true } },
        work_locations: { select: { id: true, name: true } },
      } } },
      orderBy: { created_at: 'desc' },
    });
    return rows.map((row) => this.serializeDeviceIdentification(row));
  }

  async createDeviceIdentification(input: {
    employee_id: string; device_uuid: string; device_label: string;
    manufacturer: string; os: string; model_info?: string | null;
  }, actorId: string, access: ModuleAccess) {
    const employee = await prisma.employees.findFirst({
      where: { id: input.employee_id, deleted_at: null },
      select: { id: true, branch_id: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });

    try {
      const row = await prisma.terminal_device_identifications.create({
        data: {
          employee_id: employee.id,
          device_uuid: input.device_uuid,
          device_label: input.device_label,
          manufacturer: input.manufacturer,
          os: input.os,
          model_info: input.model_info || null,
          status: 'pending',
          registered_by: actorId,
        },
        include: { employees: { select: {
          id: true, first_name: true, last_name: true, email: true, employee_code: true,
          department: true, site: true, branch_id: true,
          branches: { select: { id: true, name: true } },
          work_locations: { select: { id: true, name: true } },
        } } },
      });
      return this.serializeDeviceIdentification(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('This device identifier is already registered');
      }
      throw error;
    }
  }

  async updateDeviceIdentificationStatus(id: string, status: 'approved' | 'rejected', actorId: string, access: ModuleAccess) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new ValidationError('Invalid device identification ID');
    }
    const existing = await prisma.terminal_device_identifications.findUnique({
      where: { id },
      include: { employees: { select: { id: true, branch_id: true } } },
    });
    if (!existing) throw new NotFoundError('Device identification not found');
    assertRecordAccess(access, { employeeId: existing.employees.id, branchId: existing.employees.branch_id }, { allowOwn: false });

    const row = await prisma.terminal_device_identifications.update({
      where: { id },
      data: { status, reviewed_by: actorId, reviewed_at: new Date(), updated_at: new Date() },
      include: { employees: { select: {
        id: true, first_name: true, last_name: true, email: true, employee_code: true,
        department: true, site: true, branch_id: true,
        branches: { select: { id: true, name: true } },
        work_locations: { select: { id: true, name: true } },
      } } },
    });
    return this.serializeDeviceIdentification(row);
  }

  private serializeDeviceIdentification(row: {
    id: string; employee_id: string; device_uuid: string; device_label: string;
    manufacturer: string; os: string; model_info: string | null; status: string;
    created_at: Date; employees: {
      id: string; first_name: string; last_name: string; email: string | null;
      employee_code: string | null; department: string | null; site: string | null;
      branches: { id: string; name: string } | null;
      work_locations: { id: string; name: string } | null;
    };
  }) {
    const employee = row.employees;
    let status = 'Pending';
    if (row.status === 'approved') status = 'Approved';
    else if (row.status === 'rejected') status = 'Rejected';
    return {
      id: row.id,
      employee_id: row.employee_id,
      user_name: `${employee.last_name || ''} ${employee.first_name || ''}`.trim(),
      phone_name: row.device_label,
      device_uuid: row.device_uuid,
      site_name: employee.work_locations?.name || employee.site || employee.branches?.name || 'Main Site',
      manufacturer: row.manufacturer,
      os: row.os,
      model_info: row.model_info || '',
      request_date: row.created_at.toISOString(),
      status,
      employees: employee,
    };
  }

  async updateEmployeePin(id: string, pin: string | null, access: ModuleAccess) {
    const employee = await prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } });
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { branchId: employee.branch_id }, { allowOwn: false });
    return prisma.employees.update({ where: { id }, data: { biometric_user_id: pin } });
  }
}

export const terminalService = new TerminalService();
