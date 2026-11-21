import { z } from 'zod';

export const itAssetSchema = z.object({
  name: z.string().trim().min(1).max(255), asset_tag: z.string().max(100).nullable().optional(), type: z.string().max(100).nullable().optional(),
  category: z.string().max(100).nullable().optional(), purchase_date: z.iso.date().nullable().optional(), description: z.string().nullable().optional(),
  condition: z.string().max(100).nullable().optional(), price: z.number().min(0).nullable().optional(), price_currency: z.string().max(10).nullable().optional(),
  site: z.string().max(255).nullable().optional(), serial_number: z.string().max(255).nullable().optional(), branch_id: z.uuid().nullable().optional(),
  employee_id: z.uuid().nullable().optional(), status: z.enum(['inventory', 'active', 'maintenance', 'retired']).optional(), photo_url: z.string().nullable().optional(), attachments: z.array(z.unknown()).optional(),
}).strict();
