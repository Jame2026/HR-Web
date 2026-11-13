import type { Request, Response, NextFunction } from 'express';
import { terminalService, TerminalService } from '../integrations/biometric/terminal.service.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';

export class TerminalController {
  constructor(private readonly service: TerminalService = terminalService) {}
  dashboard = async (_req: Request, res: Response, next: NextFunction) => {
    try { return res.json({ success: true, data: await this.service.dashboard() }); } catch (error) { next(error); }
  };
  createLocation = async (req: Request, res: Response, next: NextFunction) => {
    try { return res.status(201).json({ success: true, data: await this.service.createLocation(req.body) }); } catch (error) { next(error); }
  };
  updateLocation = async (req: Request, res: Response, next: NextFunction) => {
    try { return res.json({ success: true, data: await this.service.updateLocation((req.params.id as string), req.body) }); } catch (error) { next(error); }
  };
  deleteLocation = async (req: Request, res: Response, next: NextFunction) => {
    try { await this.service.softDeleteLocation((req.params.id as string)); return res.status(204).send(); } catch (error) { next(error); }
  };
  createDevice = async (req: Request, res: Response, next: NextFunction) => {
    try { return res.status(201).json({ success: true, data: await this.service.createDevice(req.body) }); } catch (error) { next(error); }
  };
  updateDevice = async (req: Request, res: Response, next: NextFunction) => {
    try { return res.json({ success: true, data: await this.service.updateDevice((req.params.id as string), req.body) }); } catch (error) { next(error); }
  };
  deleteDevice = async (req: Request, res: Response, next: NextFunction) => {
    try { await this.service.deleteDevice((req.params.id as string)); return res.status(204).send(); } catch (error) { next(error); }
  };
  pingDevice = async (req: Request, res: Response, next: NextFunction) => {
    try { return res.json({ success: true, data: await this.service.pingDevice((req.params.id as string)) }); } catch (error) { next(error); }
  };
  syncEmployees = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ids = [...new Set((req.body.employeeIds || []) as string[])];
      return res.status(201).json({ success: true, data: await this.service.syncEmployees((req.params.id as string), ids) });
    } catch (error) { next(error); }
  };
  queueCommands = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.service.queueCommands(req.body.commands);
      return res.status(201).json({ success: true, data: { queued: req.body.commands.length } });
    } catch (error) { next(error); }
  };
  deviceIdentifications = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await requireModuleAccess(req, 'terminal');
      return res.json({ success: true, data: await this.service.deviceIdentifications(access) });
    } catch (error) { next(error); }
  };
  createDeviceIdentification = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await requireModuleAccess(req, 'terminal');
      const result = await this.service.createDeviceIdentification(req.body, req.user!.id, access);
      return res.status(201).json({ success: true, data: result });
    } catch (error) { next(error); }
  };
  updateDeviceIdentificationStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await requireModuleAccess(req, 'terminal');
      const result = await this.service.updateDeviceIdentificationStatus(
        req.params.id as string, req.body.status, req.user!.id, access,
      );
      return res.json({ success: true, data: result });
    } catch (error) { next(error); }
  };
  updateEmployeePin = async (req: Request, res: Response, next: NextFunction) => {
    try { return res.json({ success: true, data: await this.service.updateEmployeePin((req.params.id as string), req.body.biometric_user_id) }); } catch (error) { next(error); }
  };
}

export const terminalController = new TerminalController();
