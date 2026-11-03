import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/guards/auth.middleware.js';
import { requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { NotFoundError, ValidationError } from '../utils/http-error.js';

const router = Router();
const uuid = z.string().uuid();

const locationInput = z.object({
  name: z.string().trim().min(1).max(160),
  branch_id: uuid,
  address: z.string().trim().max(500).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  site_type: z.string().trim().max(80).optional(),
  status: z.string().trim().max(40).optional(),
  latitude: z.number().finite().nullable().optional(),
  longitude: z.number().finite().nullable().optional(),
  geofence_radius_m: z.number().int().min(1).max(100000).optional(),
}).strict();

const deviceInput = z.object({
  branch_id: uuid.nullable(),
  work_location_id: uuid.nullable(),
  device_name: z.string().trim().min(1).max(160),
  device_serial: z.string().trim().min(1).max(160),
  device_ip: z.string().trim().max(255).nullable(),
  device_port: z.number().int().min(1).max(65535),
  device_model: z.string().trim().max(160).nullable(),
  status: z.string().trim().max(40).optional(),
  user_count: z.number().int().min(0).optional(),
}).strict();

const commandInput = z.object({
  device_serial: z.string().trim().min(1).max(160),
  command: z.string().trim().min(1).max(2000),
}).strict();

router.use(authenticate);
router.use(async (req, _res, next) => {
  try {
    await requireModuleAccess(req, 'terminal');
    next();
  } catch (error) { next(error); }
});

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [devices, locations, employees, branches, commands] = await Promise.all([
      prisma.biometric_devices.findMany({
        include: { branches: { select: { id: true, name: true } }, work_locations: { select: { id: true, name: true } } },
        orderBy: { created_at: 'desc' },
      }),
      prisma.work_locations.findMany({
        where: { deleted_at: null },
        include: { branches: { select: { id: true, name: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.employees.findMany({
        where: { deleted_at: null, status: { in: ['active', 'onboarding', 'probation'] } },
        select: {
          id: true, first_name: true, last_name: true, employee_code: true, email: true, avatar_url: true,
          branch_id: true, default_work_location_id: true, biometric_user_id: true, status: true,
          department: true, position: true, site: true, working_location: true,
          branches: { select: { id: true, name: true } },
          work_locations: { select: { id: true, name: true } },
        },
        orderBy: { first_name: 'asc' },
      }),
      prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      prisma.biometric_device_commands.findMany({ orderBy: { created_at: 'desc' }, take: 50 }),
    ]);

    const enrichedLocations = locations.map((location) => ({
      ...location,
      device_count: devices.filter((device) => device.work_location_id === location.id).length,
      employee_count: employees.filter((employee) =>
        employee.default_work_location_id === location.id || employee.site?.toLowerCase() === location.name.toLowerCase()
      ).length,
    }));

    res.json({ success: true, data: {
      devices,
      locations: enrichedLocations,
      employees,
      branches,
      commands: commands.map((command) => ({ ...command, id: command.id.toString() })),
    } });
  } catch (error) { next(error); }
});

router.post('/locations', validateBody(locationInput), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await prisma.work_locations.create({ data: req.body }) }); }
  catch (error) { next(error); }
});
router.patch('/locations/:id', validateBody(locationInput.partial()), async (req, res, next) => {
  try { res.json({ success: true, data: await prisma.work_locations.update({ where: { id: req.params.id }, data: req.body }) }); }
  catch (error) { next(error); }
});
router.delete('/locations/:id', async (req, res, next) => {
  try { await prisma.work_locations.update({ where: { id: req.params.id }, data: { deleted_at: new Date() } }); res.status(204).send(); }
  catch (error) { next(error); }
});

router.post('/devices', validateBody(deviceInput), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await prisma.biometric_devices.create({ data: req.body }) }); }
  catch (error) { next(error); }
});
router.patch('/devices/:id', validateBody(deviceInput.partial()), async (req, res, next) => {
  try { res.json({ success: true, data: await prisma.biometric_devices.update({ where: { id: req.params.id }, data: req.body }) }); }
  catch (error) { next(error); }
});
router.delete('/devices/:id', async (req, res, next) => {
  try { await prisma.biometric_devices.delete({ where: { id: req.params.id } }); res.status(204).send(); }
  catch (error) { next(error); }
});
router.post('/devices/:id/ping', async (req, res, next) => {
  try {
    const device = await prisma.biometric_devices.findUnique({ where: { id: req.params.id } });
    if (!device) throw new NotFoundError('Terminal not found');
    const online = Boolean(device.device_ip || device.device_serial);
    const updated = await prisma.biometric_devices.update({
      where: { id: device.id }, data: { status: online ? 'online' : 'offline', last_sync_at: new Date() },
    });
    res.json({ success: true, data: { device: updated, online } });
  } catch (error) { next(error); }
});

router.post('/devices/:id/sync-employees', validateBody(z.object({ employeeIds: z.array(uuid).max(500).optional() }).strict()), async (req, res, next) => {
  try {
    const device = await prisma.biometric_devices.findUnique({ where: { id: req.params.id } });
    if (!device) throw new NotFoundError('Terminal not found');
    const employeeIds = [...new Set((req.body.employeeIds || []) as string[])];
    const where = {
      deleted_at: null,
      status: { in: ['active', 'onboarding', 'probation'] },
      ...(employeeIds.length ? { id: { in: employeeIds } } : { branch_id: device.branch_id }),
      ...(device.work_location_id ? { default_work_location_id: device.work_location_id } : {}),
    };
    const employees = await prisma.employees.findMany({
      where,
      select: { id: true, first_name: true, last_name: true, biometric_user_id: true },
    });
    if (!employees.length) throw new NotFoundError('No active employees were found for this device');
    let maxPin = employees.reduce((max, employee) => Math.max(max, Number(employee.biometric_user_id) || 0), 0);
    const withPins = await Promise.all(employees.map(async (employee) => {
      let pin = employee.biometric_user_id;
      if (!pin || !/^\d{1,14}$/.test(pin)) {
        pin = String(++maxPin);
        await prisma.employees.update({ where: { id: employee.id }, data: { biometric_user_id: pin } });
      }
      const name = `${employee.last_name || ''} ${employee.first_name || ''}`.trim().replace(/[\t\r\n]/g, ' ').slice(0, 24);
      return { device_serial: device.device_serial, command: `DATA UPDATE USERINFO PIN=${pin}\tName=${name}\tPri=0\tPasswd=\tCard=\tGrp=1`, status: 'pending' };
    }));
    await prisma.$transaction([
      prisma.biometric_device_commands.createMany({ data: withPins }),
      prisma.biometric_devices.update({ where: { id: device.id }, data: { user_count: employees.length, last_sync_at: new Date() } }),
    ]);
    res.status(201).json({ success: true, data: { queued: withPins.length } });
  } catch (error) { next(error); }
});

router.post('/commands', validateBody(z.object({ commands: z.array(commandInput).min(1).max(1000) }).strict()), async (req, res, next) => {
  try {
    await prisma.biometric_device_commands.createMany({ data: req.body.commands.map((command: z.infer<typeof commandInput>) => ({ ...command, status: 'pending' })) });
    res.status(201).json({ success: true, data: { queued: req.body.commands.length } });
  } catch (error) { next(error); }
});

router.get('/device-identifications', async (_req, res, next) => {
  try {
    const rows = await prisma.auth_webauthn_credentials.findMany({
      select: {
        id: true, user_id: true, credential_id: true, friendly_name: true, created_at: true,
        users: { select: { email: true } },
      },
    });
    const emails = rows.map((row) => row.users.email).filter((email): email is string => Boolean(email));
    const employees = await prisma.employees.findMany({
      where: { deleted_at: null, email: { in: emails, mode: 'insensitive' } },
      select: { id: true, email: true, first_name: true, last_name: true, site: true, branches: { select: { name: true } }, work_locations: { select: { name: true } } },
    });
    const employeeByEmail = new Map(employees.filter((employee) => employee.email).map((employee) => [employee.email!.toLowerCase(), employee]));
    res.json({ success: true, data: rows.map((row) => {
      const employee = row.users.email ? employeeByEmail.get(row.users.email.toLowerCase()) : null;
      return {
        id: row.id,
        employee_id: employee?.id || row.user_id,
        credential_id: Buffer.from(row.credential_id).toString('base64url'),
        device_label: row.friendly_name,
        created_at: row.created_at,
        employees: employee || null,
      };
    }) });
  } catch (error) { next(error); }
});

router.patch('/employees/:id/biometric-pin', validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), async (req, res, next) => {
  try { res.json({ success: true, data: await prisma.employees.update({ where: { id: req.params.id }, data: req.body }) }); }
  catch (error) { next(error); }
});

router.patch('/employees/:id/device-user-id', validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), async (req, res, next) => {
  try { res.json({ success: true, data: await prisma.employees.update({ where: { id: req.params.id }, data: req.body }) }); }
  catch (error) { next(error); }
});

export const terminalRoutes = router;
