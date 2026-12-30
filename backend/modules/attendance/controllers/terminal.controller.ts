import type { Request, Response, NextFunction } from 'express';
import { terminalService, TerminalService } from '../integrations/biometric/terminal.service.js';
import { clockLocations } from '../integrations/biometric/clock-locations.js';
import { requireModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { companyAccess } from '../../organization/routes/organization-configuration.routes.js';

/** Every terminal request is limited to the BUs the caller may see. */
function handle(run: (req: Request, access: ModuleAccess) => Promise<unknown>, status = 200) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await run(req, await requireModuleAccess(req, 'terminal'));
      return status === 204 ? res.status(204).send() : res.status(status).json({ success: true, data });
    } catch (error) { next(error); }
  };
}

const paramId = (req: Request) => req.params.id as string;

export class TerminalController {
  constructor(private readonly service: TerminalService = terminalService) {}
  dashboard = handle((_req, access) => this.service.dashboard(access));
  clockLocations = handle(async (req, access) => {
    // Adding and editing locations is limited to company-wide administrators.
    const canManage = await companyAccess(req).then(() => true, () => false);
    return { ...await clockLocations(access), canManage };
  });
  createDevice = handle((req, access) => this.service.createDevice(req.body, access), 201);
  updateDevice = handle((req, access) => this.service.updateDevice(paramId(req), req.body, access));
  deleteDevice = handle((req, access) => this.service.deleteDevice(paramId(req), access), 204);
  pingDevice = handle((req, access) => this.service.pingDevice(paramId(req), access));
  syncEmployees = handle((req, access) => this.service.syncEmployees(paramId(req), [...new Set((req.body.employeeIds || []) as string[])], access), 201);
  queueCommands = handle(async (req, access) => {
    await this.service.queueCommands(req.body.commands, access);
    return { queued: req.body.commands.length };
  }, 201);
  deviceIdentifications = handle((_req, access) => this.service.deviceIdentifications(access));
  createDeviceIdentification = handle((req, access) => this.service.createDeviceIdentification(req.body, req.user!.id, access), 201);
  updateDeviceIdentificationStatus = handle((req, access) => this.service.updateDeviceIdentificationStatus(paramId(req), req.body.status, req.user!.id, access));
  updateEmployeePin = handle((req, access) => this.service.updateEmployeePin(paramId(req), req.body.biometric_user_id, access));
}

export const terminalController = new TerminalController();
