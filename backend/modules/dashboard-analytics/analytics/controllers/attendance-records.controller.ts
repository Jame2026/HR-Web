import { z } from 'zod';
import { attendanceRecordsReport, RECORD_SOURCES, RECORD_STATUSES } from '../services/attendance-records.js';
import { baseQueryShape, reportHandler } from './report-request.js';

const querySchema = z.object({
  ...baseQueryShape,
  view: z.enum(['day', 'employee']).default('day'),
  status: z.enum(RECORD_STATUSES).optional(),
  source: z.enum(RECORD_SOURCES).optional(),
  person: z.uuid().optional(),
  sort: z.string().max(30).optional(),
}).strict();

export const attendanceRecords = reportHandler('Attendance Records', querySchema, attendanceRecordsReport);
