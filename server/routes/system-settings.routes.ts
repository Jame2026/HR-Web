import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

/**
 * system_settings key/value store, mounted at /settings/system.
 * - Secrets (passwords, tokens, keys) are write-only: reads return value "" with is_set.
 * - Writing needs a company-wide 'settings' role or a global admin (settings are company-wide).
 */
const router = Router();
router.use(authenticate);

// redis_url can carry the Redis password (redis://user:pass@host).
const SECRET = /(pass(word)?|secret|token|api[_-]?key|private[_-]?key|redis_url)/i;
export const isSecretSetting = (key: string) => SECRET.test(key);
const keyName = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/);

/** Company-wide 'settings' role or a global admin; settings and infrastructure config are company-wide. */
export async function requireCompanySettings(req: Request, _res: Response, next: NextFunction) {
  try {
    const access = await getModuleAccess(req, 'settings');
    if (!access.global && !(access.hasModule && !access.branchId)) throw new ForbiddenError('Company-wide settings access is required');
    next();
  } catch (error) { next(error); }
}

function present(row: { key: string; value: string | null; type: string | null; updated_at: Date }) {
  if (!isSecretSetting(row.key)) return { key: row.key, value: row.value, type: row.type, updated_at: row.updated_at };
  return { key: row.key, value: '', type: row.type, updated_at: row.updated_at, is_set: Boolean(row.value) };
}

router.get('/', async (req, res, next) => {
  try {
    const raw = typeof req.query.keys === 'string' ? req.query.keys.split(',').map((key) => key.trim()).filter(Boolean) : null;
    if (raw && raw.some((key) => !keyName.safeParse(key).success)) throw new ValidationError('Invalid setting key');
    const rows = await prisma.system_settings.findMany({ where: raw ? { key: { in: raw.slice(0, 200) } } : {}, orderBy: { key: 'asc' } });
    res.json({ success: true, data: rows.map(present) });
  } catch (error) { next(error); }
});

router.put('/', requireCompanySettings, async (req, res, next) => {
  try {
    const body = z.object({
      entries: z.array(z.object({
        key: keyName,
        value: z.union([z.string().max(100_000), z.number(), z.boolean()]).nullable(),
        type: z.string().max(50).optional(),
      }).strict()).min(1).max(200),
    }).strict().safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid settings', body.error.flatten());
    let written = 0;
    await prisma.$transaction(async (tx) => {
      for (const entry of body.data.entries) {
        const value = entry.value == null ? null : String(entry.value);
        // An empty secret means "keep the saved one" (the form never receives it back).
        if (isSecretSetting(entry.key) && !value) continue;
        await tx.system_settings.upsert({
          where: { key: entry.key },
          create: { key: entry.key, value, type: entry.type ?? null },
          update: { value, ...(entry.type ? { type: entry.type } : {}), updated_at: new Date() },
        });
        written += 1;
      }
    });
    try {
      await prisma.audit_logs.create({ data: {
        module: 'settings', action: 'updated', entity_type: 'system_setting', actor_name: req.user?.email || req.user?.id || 'Unknown',
        actor_role: req.user?.role || 'Staff', description: `Updated settings: ${body.data.entries.map((entry) => entry.key).slice(0, 30).join(', ')}`,
      } });
    } catch { /* audit is best effort */ }
    res.json({ success: true, data: { written } });
  } catch (error) { next(error); }
});

export const systemSettingsRoutes = router;
