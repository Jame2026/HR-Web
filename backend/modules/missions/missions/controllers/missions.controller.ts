import { routeParam } from '../../../../utils/route-param.js';
import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../../controllers/base.controller.js';
import { MissionsService, missionsService } from '../services/missions.service.js';
import { z } from 'zod';
import { getRequestAccess, assertRecordAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { assertStorageUrl } from '../../../documents-storage/services/storage-url-policy.js';
import { validateMissionAttachments } from '../services/mission-attachment-access.js';
import { MissionCommentSchema } from '../../../../validators/missions.validator.js';
import type {
  ListMissionsQuery,
  MissionCreateDTO,
  MissionUpdateDTO,
} from '../../../../validators/missions.validator.js';

export class MissionsController extends BaseController {
  constructor(private readonly service: MissionsService = missionsService) {
    super();
  }

  submitScheduledTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ employeeIds: z.array(z.uuid()).min(1).max(100, 'A mission can include at most 100 employees').superRefine((ids, ctx) => { if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'Employee IDs must be unique' }); }), branchId: z.uuid().nullable(), title: z.string().trim().min(1).max(300), description: z.string().max(20000), outsideWork: z.boolean(), missionType: z.string().max(100), missionFor: z.enum(['daily', 'hourly', 'half_day']), fromDate: z.iso.date(), toDate: z.iso.date(), fromTime: z.string().nullable(), toTime: z.string().nullable(), totalDays: z.number().positive().max(365), remark: z.string().nullable(), attachmentUrl: z.string().max(50000).nullable(), attachmentName: z.string().max(500).nullable(), address: z.string().trim().max(500).nullable().optional(), latitude: z.number().min(-90).max(90).nullable().optional(), longitude: z.number().min(-180).max(180).nullable().optional(), accuracyM: z.number().int().min(0).nullable().optional(), autoApprove: z.boolean().optional().default(false) }).strict().refine((v) => (v.latitude == null) === (v.longitude == null), { message: 'Latitude and longitude must be provided together', path: ['latitude'] }).safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid scheduled task', z.flattenError(body.error));
      const module = body.data.outsideWork ? 'attendance' : 'missions';
      const access = await getRequestAccess(req, module);
      if (body.data.outsideWork) assertRecordAccess(access, { branchId: body.data.branchId }, { allowOwn: false });
      if (body.data.outsideWork) assertStorageUrl(req, 'attachmentUrl', body.data.attachmentUrl);
      else await validateMissionAttachments(req, body.data.employeeIds[0], body.data.attachmentUrl);
      // Like Time Request's "Create New": only a super admin may skip the approval flow.
      if (body.data.autoApprove && (body.data.outsideWork || !access.isSuperAdmin)) {
        throw new ForbiddenError('Only super administrators can automatically approve missions');
      }
      return this.created(res, await this.service.submitScheduledTask(access, {
        ...body.data, assignedBy: req.user?.employeeId ?? null,
      }, req.user?.id ?? null, { name: req.user?.email || 'Administrator', role: req.user?.role || 'Super Admin' }));
    } catch (error) { next(error); }
  };

  getTypes = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getMissionTypes();
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  getCreationContext = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ outsideWork: z.enum(['true', 'false']).optional(), branchId: z.uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid mission creation context', z.flattenError(query.error));
      const data = await this.service.getCreationEmployees(req, query.data.outsideWork === 'true', query.data.branchId);
      return this.ok(res, data);
    } catch (error) { next(error); }
  };

  saveTypes = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.saveMissionTypes(req, req.body);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listMissions(req, req.query as ListMissionsQuery);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  getTeamNotice = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().parse(req.params.id);
      res.setHeader('Cache-Control', 'private, no-store');
      return this.ok(res, await this.service.getTeamNotice(id, req.user!.id));
    } catch (error) { next(error); }
  };

  getOne = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getMission(req, routeParam((req.params.id as string)));
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.createMission(req, req.body as MissionCreateDTO);
      return this.created(res, data);
    } catch (e) { next(e); }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.updateMission(req, routeParam((req.params.id as string)), req.body as MissionUpdateDTO);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  voidMission = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ remark: z.string().trim().min(1).max(4000) }).strict().safeParse(req.body ?? {});
      if (!body.success) throw new ValidationError('A void reason is required (up to 4000 characters).');
      const data = await this.service.voidMission(req, routeParam((req.params.id as string)), body.data.remark);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ reason: z.string().trim().min(1).max(4000) }).strict().safeParse(req.body ?? {});
      if (!body.success) throw new ValidationError('A delete reason is required (up to 4000 characters).');
      const data = await this.service.deleteMission(req, routeParam((req.params.id as string)), body.data.reason);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  getComments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getComments(req, (req.params.id as string));
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  addComment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = MissionCommentSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid mission comment', z.flattenError(parsed.error));
      const data = await this.service.addComment(req, (req.params.id as string), parsed.data.content);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };
}

export const missionsController = new MissionsController();
