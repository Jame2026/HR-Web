import { z } from 'zod';
import { isSystemFont } from '../system-font.js';
import { isCheckoutAlertSetting, parseAlertDistances } from '../../../attendance/services/geofence-flow.js';
import { approvalModuleKeyPrefix } from '../../../approval-flows/repositories/approval-module-settings.js';

const keyName = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/);

export const systemSettingsUpdateSchema = z.object({
  entries: z.array(z.object({
    key: keyName,
    value: z.union([z.string().max(100_000), z.number(), z.boolean()]).nullable(),
    type: z.string().max(50).optional(),
  }).strict().superRefine((entry, context) => {
    if (entry.key.startsWith(approvalModuleKeyPrefix)) {
      context.addIssue({ code: 'custom', path: ['key'], message: 'Manage approval modules in Approval Flows' });
    }
    if (isCheckoutAlertSetting(entry.key) && entry.value !== null && !parseAlertDistances(entry.value)) {
      context.addIssue({ code: 'custom', path: ['value'], message: 'Alert distances must be JSON with numbers 0 < first_m < second_m <= 100000' });
    }
    if (entry.key === 'font_family' && !isSystemFont(entry.value)) {
      context.addIssue({ code: 'custom', path: ['value'], message: 'Unsupported system font' });
    }
    if (entry.key === 'theme_mode' && entry.value !== null && !['both', 'light', 'dark'].includes(String(entry.value))) {
      context.addIssue({ code: 'custom', path: ['value'], message: 'Theme mode must be both, light or dark' });
    }
  })).min(1).max(200),
}).strict();

export type SystemSettingsUpdate = z.infer<typeof systemSettingsUpdateSchema>;
