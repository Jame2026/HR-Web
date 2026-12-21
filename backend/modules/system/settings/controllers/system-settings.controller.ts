import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { systemSettingsService, isSecretSetting, isRestrictedSetting } from '../services/system-settings.service.js';
import { hasCompanySettings } from '../routes/system-settings.routes.js';
import { actorDisplayName } from '../../../../services/actor-name.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { systemSettingsUpdateSchema } from '../validators/system-settings.validator.js';

export const systemSettingsController = {
  list: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const raw = typeof req.query.keys === 'string'
        ? req.query.keys.split(',').map((key) => key.trim()).filter(Boolean)
        : null;
      if (raw && raw.length > 100) throw new ValidationError('Too many setting keys requested');
      const keyName = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/);
      if (raw?.some((key) => !keyName.safeParse(key).success)) throw new ValidationError('Invalid setting key');
      const fullView = await hasCompanySettings(req);
      const rows = (await systemSettingsService.list(raw)).filter((row) => fullView || !isRestrictedSetting(row.key));
      const data = rows.map((row) => isSecretSetting(row.key)
        ? { key: row.key, value: '', type: row.type, updated_at: row.updated_at, is_set: Boolean(row.value) }
        : { key: row.key, value: row.value, type: row.type, updated_at: row.updated_at });
      res.set('Cache-Control', 'private, no-store');
      return res.json({ success: true, data });
    } catch (error) { return next(error); }
  },
  update: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = systemSettingsUpdateSchema.safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid settings', z.flattenError(body.error));
      const result = await systemSettingsService.update(
        body.data,
        await actorDisplayName(req),
        req.user?.role || 'Staff',
      );
      return res.json({ success: true, data: result });
    } catch (error) { return next(error); }
  },
};
