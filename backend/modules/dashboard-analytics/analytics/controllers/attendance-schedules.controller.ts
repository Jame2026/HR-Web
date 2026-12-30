import { z } from 'zod';
import { attendanceSchedulesReport } from '../services/attendance-schedules.js';
import { baseQueryShape, reportHandler } from './report-request.js';

const querySchema = z.object({
  ...baseQueryShape,
  view: z.enum(['shift', 'employee']).default('shift'),
  shift: z.string().trim().max(200).optional(),
  sort: z.string().max(30).optional(),
}).strict();

export const attendanceSchedules = reportHandler('Attendance Schedules', querySchema, attendanceSchedulesReport);
