import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { hireDataService } from '../services/hire-data.service.js';
import { ValidationError } from '../utils/http-error.js';
export const hireDataController = { get: async (req: Request, res: Response, next: NextFunction) => { try { const p=z.string().uuid().optional().safeParse(req.query.branchId); if(!p.success) throw new ValidationError('Invalid branch ID'); res.json({success:true,data:await hireDataService.getHireData(p.data)}); } catch(e){next(e);} } };
