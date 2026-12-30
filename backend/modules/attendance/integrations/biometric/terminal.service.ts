import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { assertRecordAccess, employeeScopeWhere, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { offlineMinutes } from './clock-locations.js';
import { assignMissingPins, ownDevice } from './terminal-enrollment.service.js';
import { devicePin, employeeDeviceName, userInfoCommand } from './terminal-commands.js';
import { writeDevice } from './device-rules.js';
import { connectionStatus } from './device-power.js';
import { deviceActivity } from './device-activity.js';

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
      prisma.biometric_device_commands.findMany({ where: { migration_item_id: null }, orderBy: { created_at: 'desc' }, take: 50 }),
    ]);
    const serials = new Set(devices.map((device) => device.device_serial));
    const commands = access.global ? allCommands : allCommands.filter((command) => serials.has(command.device_serial));
    const enrichedLocations = locations.map((location) => ({
      ...location,
      device_count: devices.filter((device) => device.work_location_id === location.id).length,
      employee_count: employees.filter((employee) => employee.default_work_location_id === location.id || employee.site?.toLowerCase() === location.name.toLowerCase()).length,
    }));
    const limit = await offlineMinutes();
    const activity = await deviceActivity(devices.map((device) => device.device_serial));
    const withStatus = devices.map((device) => ({
      ...device,
      connection_status: connectionStatus(device, limit),
      clock_ins_today: activity.clockIns.get(device.device_serial) ?? 0,
      // The last time the machine answered a request, which is not the same as its last contact.
      last_answer_at: activity.answers.get(device.device_serial) ?? null,
    }));
    return { devices: withStatus, locations: enrichedLocations, employees, branches, commands: commands.map((command) => ({ ...command, id: command.id.toString() })) };
  }
  createDevice(data: Record<string, unknown>, access: ModuleAccess) {
    assertRecordAccess(access, { branchId: data.branch_id as string | null }, { allowOwn: false });
    // "offline" with no contact time means waiting: only the machine itself can make it online.
    const { status: _status, ...values } = data;
    return writeDevice(values, undefined, (tx) => tx.biometric_devices.create({ data: { ...values, status: 'offline' } as never }));
  }

  async updateDevice(id: string, data: Record<string, unknown>, access: ModuleAccess) {
    const existing = await ownDevice(id, access);
    if (data.branch_id !== undefined) assertRecordAccess(access, { branchId: data.branch_id as string | null }, { allowOwn: false });
    const { status: _status, ...values } = data;
    return writeDevice(values, existing, (tx) => tx.biometric_devices.update({ where: { id }, data: values as never }));
  }

  async deleteDevice(id: string, access: ModuleAccess) {
    await ownDevice(id, access);
    return prisma.biometric_devices.delete({ where: { id } });
  }

  /** Devices push to the server, so "online" means heard from recently. Asking must not count as hearing. */
  async pingDevice(id: string, access: ModuleAccess) {
    const device = await ownDevice(id, access);
    const limit = (await offlineMinutes()) * 60_000;
    return { device, online: !device.disabled_at && Boolean(device.last_sync_at && Date.now() - device.last_sync_at.getTime() <= limit) };
  }

  async syncEmployees(deviceId: string, employeeIds: string[], access: ModuleAccess) {
    const device = await ownDevice(deviceId, access);
    if (device.disabled_at) throw new ConflictError('This device is turned off. Turn it on first');
    const waiting = await prisma.biometric_device_commands.count({
      where: { device_serial: device.device_serial, status: 'pending', command: { startsWith: 'DATA UPDATE USERINFO' } },
    });
    if (waiting && !employeeIds.length) throw new ConflictError('A sync is already waiting for this device');
    const where = {
      deleted_at: null,
      status: { in: ['active', 'onboarding', 'probation'] },
      ...(employeeIds.length ? { id: { in: employeeIds } } : {}),
      // Punches are only matched inside the device's BU.
      ...(device.branch_id || !employeeIds.length ? { branch_id: device.branch_id } : {}),
      ...(device.work_location_id ? { default_work_location_id: device.work_location_id } : {}),
      ...(access.global ? {} : { AND: [{ branch_id: access.branchId }] }),
    };
    const employees = await prisma.employees.findMany({ where, select: { id: true, first_name: true, last_name: true } });
    if (!employees.length) throw new NotFoundError('No active employees were found for this device');
    const { pins } = await assignMissingPins(employees.map((employee) => employee.id));
    const commands = employees.flatMap((employee) => {
      const pin = devicePin(pins.get(employee.id));
      if (pin === null) return [];
      return [{ device_serial: device.device_serial, command: userInfoCommand(pin, employeeDeviceName(employee)), status: 'pending' }];
    });
    if (!commands.length) throw new ValidationError('No employee has a numeric Device User ID to send');
    await prisma.$transaction([
      prisma.biometric_device_commands.createMany({ data: commands }),
      prisma.biometric_devices.update({ where: { id: device.id }, data: { user_count: commands.length } }),
    ]);
    return { queued: commands.length, skipped: employees.length - commands.length };
  }

  async queueCommands(commands: Array<{ device_serial: string; command: string }>, access: ModuleAccess) {
    // Free-text machine commands can erase users or logs, so only company-wide administrators may send them.
    if (!access.global) throw new ForbiddenError('Company-wide access is required to send device commands');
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
}

export const terminalService = new TerminalService();
