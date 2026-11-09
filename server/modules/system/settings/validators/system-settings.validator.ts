import { z } from 'zod';

const keyName = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/);

export const systemSettingsUpdateSchema = z.object({
  entries: z.array(z.object({
    key: keyName,
    value: z.union([z.string().max(100_000), z.number(), z.boolean()]).nullable(),
    type: z.string().max(50).optional(),
  }).strict()).min(1).max(200),
}).strict();

export type SystemSettingsUpdate = z.infer<typeof systemSettingsUpdateSchema>;
