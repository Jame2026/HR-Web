import { z } from 'zod';
import { attendanceSummary, SORT_COLUMNS } from '../services/attendance-summary.js';
import { baseQueryShape, reportHandler } from './report-request.js';

const querySchema = z.object({
  ...baseQueryShape,
  sort: z.enum(Object.keys(SORT_COLUMNS) as [keyof typeof SORT_COLUMNS]).default('employee'),
}).strict();

export const attendanceSummaryReport = reportHandler('Attendance Summary', querySchema,
  (query) => attendanceSummary({ ...query, direction: query.direction ?? 'asc' }));
