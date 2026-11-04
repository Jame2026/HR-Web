<<<<<<< HEAD
import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/guards/auth.middleware.js';
import { requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { terminalController } from '../controllers/terminal.controller.js';

const router = Router();
const uuid = z.string().uuid();
const locationInput = z.object({
  name: z.string().trim().min(1).max(160), branch_id: uuid,
  address: z.string().trim().max(500).nullable().optional(), city: z.string().trim().max(120).nullable().optional(),
  site_type: z.string().trim().max(80).optional(), status: z.string().trim().max(40).optional(),
  latitude: z.number().finite().nullable().optional(), longitude: z.number().finite().nullable().optional(), geofence_radius_m: z.number().int().min(1).max(100000).optional(),
}).strict();
const deviceInput = z.object({
  branch_id: uuid.nullable(), work_location_id: uuid.nullable(), device_name: z.string().trim().min(1).max(160),
  device_serial: z.string().trim().min(1).max(160), device_ip: z.string().trim().max(255).nullable(),
  device_port: z.number().int().min(1).max(65535), device_model: z.string().trim().max(160).nullable(),
  status: z.string().trim().max(40).optional(), user_count: z.number().int().min(0).optional(),
}).strict();
const commandInput = z.object({ device_serial: z.string().trim().min(1).max(160), command: z.string().trim().min(1).max(2000) }).strict();

router.use(authenticate);
router.use(async (req, _res, next) => {
  try { await requireModuleAccess(req, 'terminal'); next(); } catch (error) { next(error); }
=======
import { Router, type Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { assertRecordAccess, requireModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/http-error.js';
import {
  DEVICE_USER_ID_PATTERN, deleteUserCommand, devicePin, deviceUserId, employeeDeviceName, enrollFingerprintCommand, nextPins, userInfoCommand,
} from '../services/terminal-commands.js';

/**
 * Attendance terminal admin ('terminal' module, module + branch rule), mounted at /attendance/terminal
 * inside the authenticated attendance router. Devices, their command queue, device user IDs and passkeys.
 * Machine commands are built on the server (services/terminal-commands.ts); clients never send command text.
 * Clock locations (work_locations) are written through the organization endpoints, not here.
 */
const router = Router();
const uuid = z.string().uuid();
const TERMINAL_STATUSES = ['active', 'onboarding', 'probation'];
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? Number(v) : v)));

const access = (req: Request) => requireModuleAccess(req, 'terminal');
/** Branch filter for list queries: a branch-bound caller sees their branch; others may pick one. */
function scopeBranch(acc: ModuleAccess, requested?: string | null) {
  return acc.branchId ?? (requested || null);
}
const branchWhere = (branch: string | null) => (branch ? { branch_id: branch } : {});
const ownBranch = (acc: ModuleAccess, branchId: string | null) => assertRecordAccess(acc, { branchId }, { allowOwn: false });

const employeeSelect = {
  id: true, first_name: true, last_name: true, employee_code: true, email: true, avatar_url: true, branch_id: true,
  default_work_location_id: true, biometric_user_id: true, status: true, department: true, position: true, site: true, working_location: true,
  branches: { select: { id: true, name: true } }, work_locations: { select: { id: true, name: true } },
} as const;
const scopedEmployees = (branch: string | null, extra: Prisma.employeesWhereInput = {}) => prisma.employees.findMany({
  where: { deleted_at: null, status: { in: TERMINAL_STATUSES }, ...branchWhere(branch), ...extra },
  select: employeeSelect, orderBy: { first_name: 'asc' },
});
type TerminalEmployee = Awaited<ReturnType<typeof scopedEmployees>>[number];

async function loadDevice(acc: ModuleAccess, id: string) {
  if (!uuid.safeParse(id).success) throw new ValidationError('Invalid device ID');
  const device = await prisma.biometric_devices.findUnique({ where: { id } });
  if (!device) throw new NotFoundError('Terminal not found');
  ownBranch(acc, device.branch_id);
  return device;
}
function auditData(req: Request, action: string, entityType: string, entityId: string | null, description: string, branchId: string | null) {
  return {
    module: 'terminal', action, entity_type: entityType, entity_id: entityId, description, branch_id: branchId,
    actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
  };
}
const audit = (req: Request, action: string, entityType: string, entityId: string | null, description: string, branchId: string | null) =>
  prisma.audit_logs.create({ data: auditData(req, action, entityType, entityId, description, branchId) });
async function queue(serial: string, commands: string[]) {
  if (commands.length) await prisma.biometric_device_commands.createMany({ data: commands.map((command) => ({ device_serial: serial, command, status: 'pending' })) });
}
/** PIN for commands, or a 400 naming the employee (the screen asks the admin to map one first). */
function requirePin(raw: string | null | undefined, e: TerminalEmployee) {
  const pin = devicePin(raw);
  if (!pin) throw new ValidationError(`${e.first_name} ${e.last_name} has no valid Device User ID (1-14 digits).`, { employeeId: e.id });
  return pin;
}

router.get('/overview', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid terminal query');
    const acc = await access(req);
    if (query.data.branchId) ownBranch(acc, query.data.branchId);
    const branch = scopeBranch(acc, query.data.branchId);
    const [devices, locations, employees, branches] = await Promise.all([
      prisma.biometric_devices.findMany({
        where: branchWhere(branch),
        include: { branches: { select: { id: true, name: true } }, work_locations: { select: { id: true, name: true } } },
        orderBy: { created_at: 'desc' },
      }),
      prisma.work_locations.findMany({ where: { deleted_at: null, ...branchWhere(branch) }, include: { branches: { select: { id: true, name: true } } }, orderBy: { name: 'asc' } }),
      scopedEmployees(branch),
      prisma.branches.findMany({ where: { deleted_at: null, ...(branch ? { id: branch } : {}) }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    ]);
    const commands = await prisma.biometric_device_commands.findMany({
      where: { device_serial: { in: devices.map((d) => d.device_serial) } }, orderBy: { created_at: 'desc' }, take: 50,
    });
    res.json({ success: true, data: plain({ devices, locations, employees, branches, commands }) });
  } catch (error) { next(error); }
});

/** Phone passkeys registered for check-in, for employees in scope. */
router.get('/device-identities', async (req, res, next) => {
  try {
    const acc = await access(req);
    const branch = scopeBranch(acc);
    const rows = await prisma.public_webauthn_credentials.findMany({
      where: { employees: { deleted_at: null, ...branchWhere(branch) } },
      select: {
        id: true, employee_id: true, credential_id: true, device_label: true, created_at: true,
        employees: { select: { id: true, first_name: true, last_name: true, site: true, branches: { select: { name: true } }, work_locations: { select: { name: true } } } },
      },
      orderBy: { created_at: 'desc' }, take: 2000,
    });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

const deviceSchema = z.object({
  branch_id: uuid.nullable().optional(),
  work_location_id: uuid.nullable().optional(),
  device_name: z.string().trim().min(1).max(120),
  device_serial: z.string().trim().regex(/^[A-Za-z0-9_-]{3,64}$/, 'Serial: 3-64 letters, digits, dash or underscore'),
  device_ip: z.string().trim().regex(/^[A-Za-z0-9.:-]{1,255}$/).nullable().optional().or(z.literal('')),
  device_port: z.number().int().min(1).max(65535).optional(),
  device_model: z.string().trim().max(120).nullable().optional(),
}).strict();

async function deviceData(acc: ModuleAccess, body: z.infer<typeof deviceSchema>) {
  const branchId = body.branch_id ?? acc.branchId ?? null;
  ownBranch(acc, branchId);
  if (body.work_location_id) {
    const site = await prisma.work_locations.findFirst({ where: { id: body.work_location_id, deleted_at: null }, select: { branch_id: true } });
    if (!site) throw new NotFoundError('Clock location not found');
    if (branchId && site.branch_id !== branchId) throw new ValidationError('Clock location belongs to another branch');
  }
  return {
    branch_id: branchId, work_location_id: body.work_location_id || null, device_name: body.device_name, device_serial: body.device_serial,
    device_ip: body.device_ip || null, device_port: body.device_port ?? 4370, device_model: body.device_model || 'ZKTeco Biometric',
  };
}
const serialTaken = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

router.post('/devices', async (req, res, next) => {
  try {
    const body = deviceSchema.safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid terminal', body.error.flatten());
    const acc = await access(req);
    const data = await deviceData(acc, body.data);
    const device = await prisma.biometric_devices.create({ data: { ...data, status: 'online' } })
      .catch((error) => { throw serialTaken(error) ? new ConflictError('A terminal with this serial is already registered') : error; });
    await audit(req, 'created', 'biometric_device', device.id, `Registered terminal ${device.device_name} (${device.device_serial})`, device.branch_id);
    res.status(201).json({ success: true, data: device });
  } catch (error) { next(error); }
});

router.patch('/devices/:id', async (req, res, next) => {
  try {
    const body = deviceSchema.safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid terminal', body.error.flatten());
    const acc = await access(req);
    const existing = await loadDevice(acc, req.params.id);
    const data = await deviceData(acc, body.data);
    const device = await prisma.biometric_devices.update({ where: { id: existing.id }, data: { ...data, updated_at: new Date() } })
      .catch((error) => { throw serialTaken(error) ? new ConflictError('A terminal with this serial is already registered') : error; });
    await audit(req, 'updated', 'biometric_device', device.id, `Updated terminal ${device.device_name} (${device.device_serial})`, device.branch_id);
    res.json({ success: true, data: device });
  } catch (error) { next(error); }
});

router.delete('/devices/:id', async (req, res, next) => {
  try {
    const acc = await access(req);
    const device = await loadDevice(acc, req.params.id);
    await prisma.biometric_devices.delete({ where: { id: device.id } });
    await audit(req, 'deleted', 'biometric_device', device.id, `Removed terminal ${device.device_name} (${device.device_serial})`, device.branch_id);
    res.json({ success: true, data: { id: device.id } });
  } catch (error) { next(error); }
});

/**
 * "Test ping" as the screen did it: marks the terminal online when it has an IP or serial and stamps
 * last_sync_at. It does not contact the machine; real liveness comes from the device's own ADMS heartbeat.
 */
router.post('/devices/:id/ping', async (req, res, next) => {
  try {
    const acc = await access(req);
    const device = await loadDevice(acc, req.params.id);
    const online = Boolean(device.device_ip || device.device_serial);
    const updated = await prisma.biometric_devices.update({ where: { id: device.id }, data: { status: online ? 'online' : 'offline', last_sync_at: new Date() } });
    res.json({ success: true, data: { online, device: updated } });
  } catch (error) { next(error); }
});

/** Queue user profiles for a terminal: chosen employees, or everyone at its site / branch. */
router.post('/devices/:id/sync-users', async (req, res, next) => {
  try {
    const body = z.object({ employeeIds: z.array(uuid).max(5000).optional() }).strict().safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid sync request');
    const acc = await access(req);
    const device = await loadDevice(acc, req.params.id);
    const ids = body.data.employeeIds?.length ? body.data.employeeIds : null;
    const targets = await scopedEmployees(scopeBranch(acc), ids
      ? { id: { in: ids } }
      : device.work_location_id ? { default_work_location_id: device.work_location_id } : device.branch_id ? { branch_id: device.branch_id } : {});
    if (!targets.length) throw new ValidationError('No active employees found matching this terminal location.');
    const commands = targets.map((e) => userInfoCommand(requirePin(deviceUserId(device.device_serial, e), e), employeeDeviceName(e)));
    await queue(device.device_serial, commands);
    await prisma.biometric_devices.update({ where: { id: device.id }, data: { last_sync_at: new Date(), user_count: targets.length } });
    await audit(req, 'updated', 'biometric_device', device.id, `Queued ${targets.length} user profile(s) for ${device.device_name}`, device.branch_id);
    res.json({ success: true, data: { queued: commands.length, employees: targets.length } });
  } catch (error) { next(error); }
});

router.post('/devices/:id/remove-user', async (req, res, next) => {
  try {
    const body = z.object({ pin: z.string().max(20) }).strict().safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid request');
    const pin = devicePin(body.data.pin);
    if (!pin) throw new ValidationError('Device User ID must be 1-14 digits');
    const acc = await access(req);
    const device = await loadDevice(acc, req.params.id);
    await queue(device.device_serial, [deleteUserCommand(pin)]);
    await audit(req, 'deleted', 'biometric_device_user', device.id, `Queued removal of PIN ${pin} from ${device.device_name}`, device.branch_id);
    res.json({ success: true, data: { queued: 1 } });
  } catch (error) { next(error); }
});

router.post('/devices/:id/enroll-fingerprint', async (req, res, next) => {
  try {
    const body = z.object({ employeeId: uuid, fingerId: z.number().int().min(0).max(9) }).strict().safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid enrollment request');
    const acc = await access(req);
    const device = await loadDevice(acc, req.params.id);
    const [emp] = await scopedEmployees(scopeBranch(acc), { id: body.data.employeeId });
    if (!emp) throw new NotFoundError('Employee not found');
    // The enrollment screen used the stored ID, or the employee code (never the made-up "1" it fell back to).
    const pin = requirePin(emp.biometric_user_id || emp.employee_code, emp);
    await queue(device.device_serial, [userInfoCommand(pin, employeeDeviceName(emp)), enrollFingerprintCommand(pin, body.data.fingerId)]);
    await audit(req, 'created', 'biometric_fingerprint', emp.id, `Queued fingerprint enrollment (finger ${body.data.fingerId}) on ${device.device_name}`, device.branch_id);
    res.json({ success: true, data: { pin, queued: 2 } });
  } catch (error) { next(error); }
});

/** Copy a terminal's users onto another, optionally removing them from the source. */
router.post('/migrate', async (req, res, next) => {
  try {
    const body = z.object({ sourceDeviceId: uuid, targetDeviceId: uuid, deleteFromSource: z.boolean() }).strict().safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid migration request');
    if (body.data.sourceDeviceId === body.data.targetDeviceId) throw new ValidationError('Source and target terminals cannot be the same');
    const acc = await access(req);
    const source = await loadDevice(acc, body.data.sourceDeviceId);
    const target = await loadDevice(acc, body.data.targetDeviceId);
    const users = await scopedEmployees(scopeBranch(acc),
      source.work_location_id ? { default_work_location_id: source.work_location_id } : source.branch_id ? { branch_id: source.branch_id } : {});
    if (!users.length) throw new ValidationError(`No active employees found on source terminal "${source.device_name}".`);
    const pins = users.map((e) => ({ e, pin: requirePin(e.biometric_user_id || e.employee_code, e) }));
    await prisma.$transaction(async (tx) => {
      await tx.biometric_device_commands.createMany({ data: pins.map(({ e, pin }) => ({ device_serial: target.device_serial, command: userInfoCommand(pin, employeeDeviceName(e)), status: 'pending' })) });
      if (body.data.deleteFromSource) {
        await tx.biometric_device_commands.createMany({ data: pins.map(({ pin }) => ({ device_serial: source.device_serial, command: deleteUserCommand(pin), status: 'pending' })) });
      }
    });
    await audit(req, 'updated', 'biometric_device', target.id, `Queued migration of ${users.length} user(s) from ${source.device_name} to ${target.device_name}`, target.branch_id);
    res.json({ success: true, data: { users: users.length, source: { serial: source.device_serial, name: source.device_name }, target: { serial: target.device_serial, name: target.device_name } } });
  } catch (error) { next(error); }
});

/** Give every in-scope active employee without a numeric Device User ID the next free one. */
router.post('/auto-assign-pins', async (req, res, next) => {
  try {
    const acc = await access(req);
    const branch = scopeBranch(acc);
    const assigned = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('terminal:auto-assign-pins'))`;
      const scoped = await tx.employees.findMany({ where: { deleted_at: null, status: { in: TERMINAL_STATUSES }, ...branchWhere(branch) }, select: { id: true, biometric_user_id: true }, orderBy: { first_name: 'asc' } });
      const unassigned = scoped.filter((e) => !e.biometric_user_id || Number.isNaN(Number.parseInt(e.biometric_user_id, 10)));
      if (!unassigned.length) return 0;
      // Continue after the highest ID across all employees, so branches never collide.
      const all = await tx.employees.findMany({ where: { deleted_at: null, biometric_user_id: { not: null } }, select: { biometric_user_id: true } });
      const pins = nextPins(all.map((e) => e.biometric_user_id), unassigned.length);
      for (const [i, e] of unassigned.entries()) await tx.employees.update({ where: { id: e.id }, data: { biometric_user_id: pins[i] } });
      await tx.audit_logs.create({ data: auditData(req, 'updated', 'employee', null, `Assigned Device User IDs to ${unassigned.length} employee(s)`, branch) });
      return unassigned.length;
    });
    res.json({ success: true, data: { assigned } });
  } catch (error) { next(error); }
});

router.patch('/employees/:id/device-user-id', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.id).success) throw new ValidationError('Invalid employee ID');
    const body = z.object({ biometric_user_id: z.string().trim().max(20).nullable() }).strict().safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid Device User ID');
    const value = body.data.biometric_user_id || null;
    if (value && !DEVICE_USER_ID_PATTERN.test(value)) throw new ValidationError('Device User ID: letters, digits, space, dot, dash or underscore (max 20)');
    const acc = await access(req);
    const emp = await prisma.employees.findFirst({ where: { id: req.params.id, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!emp) throw new NotFoundError('Employee not found');
    ownBranch(acc, emp.branch_id);
    if (value) {
      // Two people with one ID would get each other's punches.
      const clash = await prisma.employees.findFirst({ where: { id: { not: emp.id }, deleted_at: null, biometric_user_id: { equals: value, mode: 'insensitive' } }, select: { first_name: true, last_name: true } });
      if (clash) throw new ConflictError(`Device User ID ${value} is already used by ${clash.first_name} ${clash.last_name}`);
    }
    await prisma.employees.update({ where: { id: emp.id }, data: { biometric_user_id: value } });
    await audit(req, 'updated', 'employee', emp.id, `Set Device User ID to ${value ?? '(none)'}`, emp.branch_id);
    res.json({ success: true, data: { id: emp.id, biometric_user_id: value } });
  } catch (error) { next(error); }
});

router.patch('/employees/:id/device-user-id', validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), async (req, res, next) => {
  try { res.json({ success: true, data: await prisma.employees.update({ where: { id: req.params.id }, data: req.body }) }); }
  catch (error) { next(error); }
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
});

router.get('/dashboard', terminalController.dashboard);
router.post('/locations', validateBody(locationInput), terminalController.createLocation);
router.patch('/locations/:id', validateBody(locationInput.partial()), terminalController.updateLocation);
router.delete('/locations/:id', terminalController.deleteLocation);
router.post('/devices', validateBody(deviceInput), terminalController.createDevice);
router.patch('/devices/:id', validateBody(deviceInput.partial()), terminalController.updateDevice);
router.delete('/devices/:id', terminalController.deleteDevice);
router.post('/devices/:id/ping', terminalController.pingDevice);
router.post('/devices/:id/sync-employees', validateBody(z.object({ employeeIds: z.array(uuid).max(500).optional() }).strict()), terminalController.syncEmployees);
router.post('/commands', validateBody(z.object({ commands: z.array(commandInput).min(1).max(1000) }).strict()), terminalController.queueCommands);
router.get('/device-identifications', terminalController.deviceIdentifications);
router.patch('/employees/:id/biometric-pin', validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), terminalController.updateEmployeePin);
router.patch('/employees/:id/device-user-id', validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), terminalController.updateEmployeePin);

export const terminalRoutes = router;
