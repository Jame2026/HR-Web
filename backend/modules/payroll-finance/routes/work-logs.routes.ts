import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { recordRouter } from '../../../routes/record-router.js';

const workLogs = Router();
workLogs.use(authenticate);
workLogs.use('/', recordRouter({
  model: 'work_logs', module: 'self-service', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  selfCreate: true, selfDelete: true, auditModule: 'attendance', selfFields: ['log_date', 'start_time', 'end_time', 'activity', 'notes'],
  softDelete: true, filters: ['employee_id', 'log_date'], orderBy: [{ log_date: 'desc' }],
}));

export const workLogRoutes = workLogs;
