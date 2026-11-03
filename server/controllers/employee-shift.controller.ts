import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { employeeShiftService } from '../services/employee-shift.service.js';
import { ValidationError } from '../utils/http-error.js';
export const employeeShiftController = { get: async (req: Request, res: Response, next: NextFunction) => { try { const id=z.string().uuid().safeParse(req.params.employeeId); if(!id.success) throw new ValidationError('Invalid employee ID'); res.json({ success:true,data:await employeeShiftService.getLatestAssignment(id.data) }); } catch(error){next(error);} } };
