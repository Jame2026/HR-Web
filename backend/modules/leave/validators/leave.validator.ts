import { z } from 'zod';

export const CreateLeaveSchema = z.object({
  leaveTypeId: z.uuid('Invalid leave type ID'),
  startDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid start date format' }),
  endDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid end date format' }),
  days: z.number().positive('Days must be greater than 0'),
  reason: z.string().max(500).optional(),
  period: z.enum(['daily', 'hourly', 'half']).optional(),
  start_minute: z.number().int().min(0).max(1439).optional(),
  end_minute: z.number().int().min(0).max(1439).optional(),
});

export type CreateLeaveDTO = z.infer<typeof CreateLeaveSchema>;
