import { prisma } from '../../../../config/database.js';
import { NotFoundError } from '../../../../utils/http-error.js';

export class TerminalService {
  async dashboard() {
    const [devices, locations, employees, branches, commands] = await Promise.all([
      prisma.biometric_devices.findMany({ include: { branches: { select: { id: true, name: true } }, work_locations: { select: { id: true, name: true } } }, orderBy: { created_at: 'desc' } }),
      prisma.work_locations.findMany({ where: { deleted_at: null }, include: { branches: { select: { id: true, name: true } } }, orderBy: { name: 'asc' } }),
      prisma.employees.findMany({
        where: { deleted_at: null, status: { in: ['active', 'onboarding', 'probation'] } },
        select: { id: true, first_name: true, last_name: true, employee_code: true, email: true, avatar_url: true, branch_id: true, default_work_location_id: true, biometric_user_id: true, status: true, department: true, position: true, site: true, working_location: true, branches: { select: { id: true, name: true } }, work_locations: { select: { id: true, name: true } } },
        orderBy: { first_name: 'asc' },
      }),
      prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      prisma.biometric_device_commands.findMany({ orderBy: { created_at: 'desc' }, take: 50 }),
    ]);
    const enrichedLocations = locations.map((location) => ({
      ...location,
      device_count: devices.filter((device) => device.work_location_id === location.id).length,
      employee_count: employees.filter((employee) => employee.default_work_location_id === location.id || employee.site?.toLowerCase() === location.name.toLowerCase()).length,
    }));
    return { devices, locations: enrichedLocations, employees, branches, commands: commands.map((command) => ({ ...command, id: command.id.toString() })) };
  }
  createLocation(data: Record<string, unknown>) { return prisma.work_locations.create({ data: data as never }); }
  updateLocation(id: string, data: Record<string, unknown>) { return prisma.work_locations.update({ where: { id }, data: data as never }); }
  softDeleteLocation(id: string) { return prisma.work_locations.update({ where: { id }, data: { deleted_at: new Date() } }); }
  createDevice(data: Record<string, unknown>) { return prisma.biometric_devices.create({ data: data as never }); }
  updateDevice(id: string, data: Record<string, unknown>) { return prisma.biometric_devices.update({ where: { id }, data: data as never }); }
  deleteDevice(id: string) { return prisma.biometric_devices.delete({ where: { id } }); }

  async pingDevice(id: string) {
    const device = await prisma.biometric_devices.findUnique({ where: { id } });
    if (!device) throw new NotFoundError('Terminal not found');
    const online = Boolean(device.device_ip || device.device_serial);
    const updated = await prisma.biometric_devices.update({ where: { id: device.id }, data: { status: online ? 'online' : 'offline', last_sync_at: new Date() } });
    return { device: updated, online };
  }

  async syncEmployees(deviceId: string, employeeIds: string[]) {
    const device = await prisma.biometric_devices.findUnique({ where: { id: deviceId } });
    if (!device) throw new NotFoundError('Terminal not found');
    const where = {
      deleted_at: null,
      status: { in: ['active', 'onboarding', 'probation'] },
      ...(employeeIds.length ? { id: { in: employeeIds } } : { branch_id: device.branch_id }),
      ...(device.work_location_id ? { default_work_location_id: device.work_location_id } : {}),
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
      prisma.biometric_devices.update({ where: { id: device.id }, data: { user_count: employees.length, last_sync_at: new Date() } }),
    ]);
    return { queued: commands.length };
  }

  queueCommands(commands: Array<{ device_serial: string; command: string }>) {
    return prisma.biometric_device_commands.createMany({ data: commands.map((command) => ({ ...command, status: 'pending' })) });
  }

  async deviceIdentifications() {
    const rows = await prisma.auth_webauthn_credentials.findMany({ select: { id: true, user_id: true, credential_id: true, friendly_name: true, created_at: true, users: { select: { email: true } } } });
    const emails = rows.map((row) => row.users.email).filter((email): email is string => Boolean(email));
    const employees = await prisma.employees.findMany({ where: { deleted_at: null, email: { in: emails, mode: 'insensitive' } }, select: { id: true, email: true, first_name: true, last_name: true, site: true, branches: { select: { name: true } }, work_locations: { select: { name: true } } } });
    const employeeByEmail = new Map(employees.filter((employee) => employee.email).map((employee) => [employee.email!.toLowerCase(), employee]));
    return rows.map((row) => {
      const employee = row.users.email ? employeeByEmail.get(row.users.email.toLowerCase()) : null;
      return { id: row.id, employee_id: employee?.id || row.user_id, credential_id: Buffer.from(row.credential_id).toString('base64url'), device_label: row.friendly_name, created_at: row.created_at, employees: employee || null };
    });
  }

  updateEmployeePin(id: string, pin: string | null) {
    return prisma.employees.update({ where: { id }, data: { biometric_user_id: pin } });
  }
}

export const terminalService = new TerminalService();
