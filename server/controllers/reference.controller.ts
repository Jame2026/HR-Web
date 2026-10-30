import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { referenceDataService } from '../services/reference-data.service.js';

export class ReferenceController extends BaseController {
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

  getBiometricDeviceReferences = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.getBiometricDeviceReferences()); }
    catch (err) { next(err); }
  };

  getManagedShifts = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.getManagedShifts(String(req.query.branchId || ''))); }
    catch (err) { next(err); }
  };
  resolveUserIds = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.resolveUserIds(req.body || {})); } catch (err) { next(err); }
  };
  createManagedShift = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.created(res, await referenceDataService.createManagedShift(req.body)); } catch (err) { next(err); }
  };
  updateManagedShift = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.updateManagedShift(req.params.shiftId, req.body)); } catch (err) { next(err); }
  };
  deleteManagedShift = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.deleteManagedShift(req.params.shiftId)); } catch (err) { next(err); }
  };
  bulkDeleteManagedShifts = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.bulkDeleteManagedShifts(req.body.ids || [])); } catch (err) { next(err); }
  };
  copyManagedShiftWeek = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.copyManagedShiftWeek(req.body)); } catch (err) { next(err); }
  };

  assignManagedShiftEmployees = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.assignManagedShiftEmployees(req.params.shiftId, req.body.employeeIds || [])); }
    catch (err) { next(err); }
  };

  removeManagedShiftAssignment = async (req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await referenceDataService.removeManagedShiftAssignment(req.params.assignmentId)); }
    catch (err) { next(err); }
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
    try { return this.ok(res, await referenceDataService.deleteLeaveType(req.params.id)); } catch (err) { next(err); }
  };
  getLeaveApprovalFlows = async (_req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.getLeaveApprovalFlows()); } catch (err) { next(err); } };
  upsertLeaveApprovalFlow = async (req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.upsertLeaveApprovalFlow(req.body)); } catch (err) { next(err); } };
  getLeaveApprovalGroups = async (_req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.getLeaveApprovalGroups()); } catch (err) { next(err); } };
  upsertLeaveApprovalGroup = async (req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.upsertLeaveApprovalGroup(req.body)); } catch (err) { next(err); } };
  deleteLeaveApprovalGroup = async (req: Request, res: Response, next: NextFunction) => { try { return this.ok(res, await referenceDataService.deleteLeaveApprovalGroup(req.params.id)); } catch (err) { next(err); } };

  getHolidays = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();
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
}

export const referenceController = new ReferenceController();
