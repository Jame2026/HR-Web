import { routeParam } from '../../../../utils/route-param.js';
import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../../controllers/base.controller.js';
import { referenceDataService } from '../services/reference-data.service.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { z } from 'zod';
import { assertRecordAccess, getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';

export class ReferenceController extends BaseController {
  private async assertBranchesAccess(req: Request) {
    const access = await getModuleAccess(req, 'branches');
    if (!access.hasModule) throw new ForbiddenError('Branch management access is required');
    return access;
  }
  getJobStatuses = async (req: Request, res: Response, next: NextFunction) => { try { await this.assertBranchesAccess(req); return this.ok(res, await referenceDataService.listJobStatuses()); } catch (error) { next(error); } };
  createJobStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.assertBranchesAccess(req);
      const body = z.object({
        name: z.string().trim().min(1).max(200),
        code: z.string().trim().max(100),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        status: z.enum(['active', 'disabled']),
        sort_order: z.number().int().min(0).max(10000),
      }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid job status', z.flattenError(body.error));
      return this.created(res, await referenceDataService.createJobStatus(body.data));
    } catch (error) { next(error); }
  };
  updateJobStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.assertBranchesAccess(req);
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({
        name: z.string().trim().min(1).max(200).optional(),
        code: z.string().trim().max(100).optional(),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        status: z.enum(['active', 'disabled']).optional(),
      }).strict().refine((value) => Object.keys(value).length > 0).safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid job status update');
      return this.ok(res, await referenceDataService.updateJobStatus(id.data, body.data));
    } catch (error) { next(error); }
  };
  deleteJobStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.assertBranchesAccess(req);
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid job status ID');
      return this.ok(res, await referenceDataService.deleteJobStatus(id.data));
    } catch (error) { next(error); }
  };
  saveBranchWorkingHours = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid branch ID');
      const result = await referenceDataService.saveBranchWorkingHours(id.data, req.body);
      return this.ok(res, result, 'Branch working hours saved');
    } catch (err) { next(err); }
  };

  updateBranchProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.record(z.string(), z.unknown()).safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid branch profile update');
      const allowed = new Set(['name','company_name','manager_name','status','location','registration_no','vat_no','industry','currency','rounding_digit','logo_url','physical_address','physical_city','physical_province','physical_postal_code','physical_country','mailing_address','mailing_city','mailing_province','mailing_postal_code','mailing_country','phone_number','email','website','legal_tax_number','legal_name','legal_business_activity','legal_address','legal_phone_number','legal_email','latitude','longitude','geofence_radius_m','is_biometrics_enabled']);
      if (!Object.keys(body.data).length || Object.keys(body.data).some((key) => !allowed.has(key))) throw new ValidationError('Unsupported or empty branch profile fields');
      return this.ok(res, await referenceDataService.updateBranchProfile(id.data, body.data), 'Branch profile updated');
    } catch (err) { next(err); }
  };

  updateScheduleSettings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid branch or work location ID');
      const scope = req.params.scope === 'branches' ? 'branch' : 'work-location';
      const body = z.object({ settings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])) }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid schedule settings', z.flattenError(body.error));
      const updated = await referenceDataService.updateScheduleSettings(scope, id.data, body.data.settings);
      return this.ok(res, updated, 'Schedule settings updated');
    } catch (err) { next(err); }
  };

  getWorkScheduleSettings = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await referenceDataService.getWorkScheduleSettings());
    } catch (err) { next(err); }
  };
  getLeaveHrReviewerSetting = async (_req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.getLeaveHrReviewerSetting()); } catch (err) { next(err); } };
  setLeaveHrReviewerSetting = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((value: unknown): value is string => typeof value === 'string') : [];
      const names = Array.isArray(req.body?.names) ? req.body.names.filter((value: unknown): value is string => typeof value === 'string') : [];
      return this.ok(res, await referenceDataService.setLeaveHrReviewerSetting(ids, names));
    } catch (err) { next(err); }
  };

  getMyRoleBranch = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.getUserRoleBranch(req.user?.email)); }
    catch (err) { next(err); }
  };

  getMyRole = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.getUserRole(req.user?.email, req.user?.id)); }
    catch (err) { next(err); }
  };

  getBiometricDeviceReferences = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await getModuleAccess(req, 'employees');
      return this.ok(res, await referenceDataService.getBiometricDeviceReferences(access.global ? undefined : access.branchId));
    }
    catch (err) { next(err); }
  };

  resolveUserIds = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.resolveUserIds(req.body || {})); } catch (err) { next(err); }
  };

  getBranches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branches = await referenceDataService.getBranches();
      return this.ok(res, branches, 'Branches retrieved');
    } catch (err) {
      next(err);
    }
  };

  getWorkLocations = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branchId = req.query.branchId as string | undefined;
      const locations = await referenceDataService.getWorkLocations(branchId);
      return this.ok(res, locations, 'Work locations retrieved');
    } catch (err) {
      next(err);
    }
  };
  createWorkLocation = async (req: Request, res: Response, next: NextFunction) => { try {
    const access = await this.assertBranchesAccess(req);
    const body = z.object({ branch_id: z.uuid() }).loose().safeParse(req.body);
    if (!body.success) throw new ValidationError('A valid branch_id is required for a work location');
    assertRecordAccess(access, { branchId: body.data.branch_id }, { allowOwn: false });
    return this.created(res, await referenceDataService.createWorkLocation(req.body));
  } catch (error) { next(error); } };
  updateWorkLocation = async (req: Request, res: Response, next: NextFunction) => { try {
    const access = await this.assertBranchesAccess(req);
    const id = z.uuid().parse(req.params.id);
    const existing = await referenceDataService.getWorkLocationScope(id);
    if (!existing) throw new ValidationError('Work location not found');
    assertRecordAccess(access, { branchId: existing.branch_id }, { allowOwn: false });
    if (req.body?.branch_id !== undefined) {
      const branchId = z.uuid().safeParse(req.body.branch_id);
      if (!branchId.success) throw new ValidationError('Invalid branch_id');
      assertRecordAccess(access, { branchId: branchId.data }, { allowOwn: false });
    }
    return this.ok(res, await referenceDataService.updateWorkLocation(id, req.body));
  } catch (error) { next(error); } };
  setDefaultWorkLocation = async (req: Request, res: Response, next: NextFunction) => { try {
    const access = await this.assertBranchesAccess(req);
    const id = z.uuid().parse(req.params.id);
    const existing = await referenceDataService.getWorkLocationScope(id);
    if (!existing) throw new ValidationError('Work location not found');
    assertRecordAccess(access, { branchId: existing.branch_id }, { allowOwn: false });
    return this.ok(res, await referenceDataService.setDefaultWorkLocation(id));
  } catch (error) { next(error); } };
  deleteWorkLocation = async (req: Request, res: Response, next: NextFunction) => { try {
    const access = await this.assertBranchesAccess(req);
    const id = z.uuid().parse(req.params.id);
    const existing = await referenceDataService.getWorkLocationScope(id);
    if (!existing) throw new ValidationError('Work location not found');
    assertRecordAccess(access, { branchId: existing.branch_id }, { allowOwn: false });
    return this.ok(res, await referenceDataService.deleteWorkLocation(id));
  } catch (error) { next(error); } };

  getDepartments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branchId = req.query.branchId as string | undefined;
      const departments = await referenceDataService.getDepartments(branchId);
      return this.ok(res, departments, 'Departments retrieved');
    } catch (err) {
      next(err);
    }
  };

  getDivisions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branchId = req.query.branchId as string | undefined;
      const divisions = await referenceDataService.getDivisions(branchId);
      return this.ok(res, divisions, 'Divisions retrieved');
    } catch (err) {
      next(err);
    }
  };

  getLeaveTypes = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const leaveTypes = await referenceDataService.getLeaveTypes();
      return this.ok(res, leaveTypes, 'Leave types retrieved');
    } catch (err) {
      next(err);
    }
  };
  deleteLeaveType = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.deleteLeaveType(routeParam(req.params.id))); } catch (err) { next(err); }
  };
  getLeaveApprovalFlows = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ unitId: z.uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid approval flow scope', z.flattenError(query.error));
      const access = await getModuleAccess(req, 'branches');
      if (!access.hasModule) throw new ForbiddenError('Branch management access is required');
      if (query.data.unitId) assertRecordAccess(access, { branchId: query.data.unitId }, { allowOwn: false });
      else if (!access.global) throw new ForbiddenError('A branch ID is required to read approval flows');
      return this.ok(res, await referenceDataService.getLeaveApprovalFlows(query.data.unitId));
    } catch (err) { next(err); }
  };
  upsertLeaveApprovalFlow = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await getModuleAccess(req, 'branches');
      if (!access.hasModule) throw new ForbiddenError('Branch management access is required');
      const unitId = z.uuid().safeParse(req.body?.unit_id);
      if (!unitId.success) throw new ValidationError('Approval flow must reference a valid branch ID');
      assertRecordAccess(access, { branchId: unitId.data }, { allowOwn: false });
      return this.ok(res, await referenceDataService.upsertLeaveApprovalFlow(req.body));
    } catch (err) { next(err); }
  };
  getLeaveApprovalGroups = async (_req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.getLeaveApprovalGroups()); } catch (err) { next(err); } };
  upsertLeaveApprovalGroup = async (req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.upsertLeaveApprovalGroup(req.body)); } catch (err) { next(err); } };
  deleteLeaveApprovalGroup = async (req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.deleteLeaveApprovalGroup(routeParam(req.params.id))); } catch (err) { next(err); } };

  getHolidays = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const year = req.query.year ? Number.parseInt(req.query.year as string, 10) : new Date().getFullYear();
      const branchId = req.query.branchId as string | undefined;
      const holidays = await referenceDataService.getHolidays(year, branchId);
      return this.ok(res, holidays, 'Holidays retrieved');
    } catch (err) {
      next(err);
    }
  };

  getShifts = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branchId = req.query.branchId as string | undefined;
      const shifts = await referenceDataService.getShifts(branchId);
      return this.ok(res, shifts, 'Shifts retrieved');
    } catch (err) {
      next(err);
    }
  };

  requireGlobalAdmin = async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id || !await referenceDataService.isGlobalAdmin(req.user.id, req.user.email)) {
        throw new ForbiddenError('Global administrator access required');
      }
      next();
    } catch (error) { next(error); }
  };
  getPositions = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.listPositions()); } catch (error) { next(error); }
  };
  getEmployeeTypes = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.listEmployeeTypes()); } catch (error) { next(error); }
  };
  getEmployeeLevels = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.listEmployeeLevels()); } catch (error) { next(error); }
  };
  getContractTypes = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.listContractTypes()); } catch (error) { next(error); }
  };
}

export const referenceController = new ReferenceController();
