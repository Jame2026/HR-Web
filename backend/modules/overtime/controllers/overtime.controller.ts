import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ValidationError } from '../../../utils/http-error.js';
import { overtimeListQuerySchema, type OvertimeCreateInput, type OvertimeStatusInput, type OvertimeVoidInput } from '../validators/overtime.validator.js';
import * as service from '../services/overtime.service.js';

export const list: RequestHandler = async (req, res, next) => {
  try {
    const parsed = overtimeListQuerySchema.safeParse(req.query);
    if (!parsed.success) throw new ValidationError('Invalid overtime filters');
    res.set('Cache-Control', 'private, no-store');
    return res.json({ success: true, data: await service.listOvertime(req, parsed.data) });
  } catch (error) { next(error); }
};

export const create: RequestHandler = async (req, res, next) => {
  try {
    const data = await service.createOvertime(req, req.body as OvertimeCreateInput);
    return res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
};

export const voidRequest: RequestHandler = async (req, res, next) => {
  try {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw new ValidationError('Invalid overtime ID');
    const data = await service.voidOvertimeRequest(req, id.data, req.body as OvertimeVoidInput);
    return res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const updateStatus: RequestHandler = async (req, res, next) => {
  try {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw new ValidationError('Invalid overtime ID');
    const data = await service.updateOvertimeStatus(req, id.data, req.body as OvertimeStatusInput);
    return res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const remove: RequestHandler = async (req, res, next) => {
  try {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw new ValidationError('Invalid overtime ID');
    const data = await service.deleteOvertime(req, id.data);
    return res.json({ success: true, data });
  } catch (error) { next(error); }
};
