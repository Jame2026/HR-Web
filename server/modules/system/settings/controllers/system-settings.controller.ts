import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { systemSettingsService, isSecretSetting } from '../services/system-settings.service.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { systemSettingsUpdateSchema } from '../validators/system-settings.validator.js';

export const systemSettingsController = {
  list: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const raw = typeof req.query.keys === 'string'
        ? req.query.keys.split(',').map((key) => key.trim()).filter(Boolean)
        : null;
      const keyName = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/);
      if (raw && raw.some((key) => !keyName.safeParse(key).success)) throw new ValidationError('Invalid setting key');
      const rows = await systemSettingsService.list(raw);
      const data = rows.map((row) => isSecretSetting(row.key)
        ? { key: row.key, value: '', type: row.type, updated_at: row.updated_at, is_set: Boolean(row.value) }
        : { key: row.key, value: row.value, type: row.type, updated_at: row.updated_at });
      return res.json({ success: true, data });
    } catch (error) { return next(error); }
  },
  update: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = systemSettingsUpdateSchema.safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid settings', body.error.flatten());
      const result = await systemSettingsService.update(
        body.data,
        req.user?.email || req.user?.id || 'Unknown',
        req.user?.role || 'Staff',
      );
      return res.json({ success: true, data: result });
    } catch (error) { return next(error); }
  },
};
