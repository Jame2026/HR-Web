import { z } from 'zod';
import { isCheckoutAlertSetting, parseAlertDistances } from '../../../attendance/services/geofence-flow.js';

const keyName = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/);

export const systemSettingsUpdateSchema = z.object({
  entries: z.array(z.object({
    key: keyName,
    value: z.union([z.string().max(100_000), z.number(), z.boolean()]).nullable(),
    type: z.string().max(50).optional(),
  }).strict().superRefine((entry, context) => {
    if (isCheckoutAlertSetting(entry.key) && entry.value !== null && !parseAlertDistances(entry.value)) {
      context.addIssue({ code: 'custom', path: ['value'], message: 'Alert distances must be JSON with numbers 0 < first_m < second_m <= 100000' });
    }
  })).min(1).max(200),
}).strict();

export type SystemSettingsUpdate = z.infer<typeof systemSettingsUpdateSchema>;
