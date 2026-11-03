import { routeParam } from '../utils/route-param.js';
import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { MissionsService, missionsService } from '../services/missions.service.js';
import type {
  ListMissionsQuery,
  MissionCreateDTO,
  MissionUpdateDTO,
} from '../validators/missions.validator.js';

export class MissionsController extends BaseController {
  constructor(private service: MissionsService = missionsService) {
    super();
  }

  getTypes = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getMissionTypes();
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  saveTypes = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.saveMissionTypes(req.body);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listMissions(req, req.query as ListMissionsQuery);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  getOne = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getMission(req, routeParam(req.params.id));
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
      const data = await this.service.updateMission(req, routeParam(req.params.id), req.body as MissionUpdateDTO);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.deleteMission(req, routeParam(req.params.id));
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  getComments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getComments(req, req.params.id);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  addComment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { content } = req.body;
      const data = await this.service.addComment(req, req.params.id, content);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };
}

export const missionsController = new MissionsController();
