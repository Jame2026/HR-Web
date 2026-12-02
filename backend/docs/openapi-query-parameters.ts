const string = { type: 'string' };
const uuid = { type: 'string', format: 'uuid' };
const date = { type: 'string', format: 'date' };

export const queryParameters: Record<string, Array<Record<string, unknown>>> = {
  'post /hr/meeting-rooms/bookings': [
    { name: 'Idempotency-Key', in: 'header', required: true, description: 'Generate a fresh UUID for a new booking. Reuse it only when retrying that same request.', schema: { ...uuid, example: '6f01503d-0ec6-45a0-9e6b-150164fbb804' } },
  ],
  'post /meeting-rooms/bookings': [
    { name: 'Idempotency-Key', in: 'header', required: true, description: 'Generate a fresh UUID for a new booking. Reuse it only when retrying that same request.', schema: { ...uuid, example: '6f01503d-0ec6-45a0-9e6b-150164fbb804' } },
  ],
  'get /reference/managed-shifts': [
    { name: 'branchId', in: 'query', description: 'Branch UUID. Required except for scope=master.', schema: uuid },
    { name: 'scope', in: 'query', schema: { type: 'string', enum: ['master', 'report'] } },
    { name: 'from', in: 'query', description: 'Optional inclusive shift date lower bound.', schema: date },
    { name: 'to', in: 'query', description: 'Optional inclusive shift date upper bound.', schema: date },
    { name: 'includeDeleted', in: 'query', description: 'Include soft-deleted shifts and assignments; requires reports access.', schema: { type: 'boolean', default: false } },
  ],
  'get /analytics/report-filters': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; the server enforces analytics or reports access and branch scope.', schema: uuid },
  ],
  'get /leaves': [
    { name: 'branchId', in: 'query', schema: uuid },
    { name: 'employeeId', in: 'query', description: 'Optional comma-separated employee UUID filter.', schema: { type: 'string', maxLength: 18499 } },
    { name: 'includeDeleted', in: 'query', description: 'Include deleted leave rows for global or branch leave managers.', schema: { type: 'boolean', default: false } },
  ],
  'get /analytics/attendance-records': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; the server enforces analytics access and branch scope.', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /analytics/report-expenses': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; reports access and branch scope are enforced by the server.', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /analytics/report-candidates': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; unassigned candidates are excluded for branch-scoped reports.', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /analytics/report-leaves': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; reports access and branch scope are enforced by the server.', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /analytics/report-payroll': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; reports access and branch scope are enforced by the server.', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /analytics/report-headcount': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; reports access and branch scope are enforced by the server.', schema: uuid },
  ],
  'get /analytics/report-onboarding': [
    { name: 'branchId', in: 'query', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /analytics/report-onboarding-tasks': [
    { name: 'branchId', in: 'query', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /analytics/report-work-logs': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; reports access and branch scope are enforced by the server.', schema: uuid },
    { name: 'dateFrom', in: 'query', schema: date },
    { name: 'dateTo', in: 'query', schema: date },
    { name: 'recordStatus', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'deleted'], default: 'all' } },
  ],
  'get /hr/meeting-rooms/bookings': [
    { name: 'scope', in: 'query', description: 'Set to report when both date bounds are omitted or includeDeleted=true; requires reports access.', schema: { type: 'string', enum: ['report'] } },
    { name: 'from', in: 'query', description: 'Inclusive booking date lower bound. Supply from or to unless scope=report.', schema: date },
    { name: 'to', in: 'query', description: 'Inclusive booking date upper bound. Supply from or to unless scope=report.', schema: date },
    { name: 'branchId', in: 'query', schema: uuid },
    { name: 'includeDeleted', in: 'query', description: 'Include soft-deleted bookings and rooms; true requires scope=report and reports access.', schema: { type: 'boolean', default: false } },
  ],
  'get /meeting-rooms/bookings': [
    { name: 'scope', in: 'query', description: 'Set to report when both date bounds are omitted or includeDeleted=true; requires reports access.', schema: { type: 'string', enum: ['report'] } },
    { name: 'from', in: 'query', description: 'Inclusive booking date lower bound. Supply from or to unless scope=report.', schema: date },
    { name: 'to', in: 'query', description: 'Inclusive booking date upper bound. Supply from or to unless scope=report.', schema: date },
    { name: 'branchId', in: 'query', schema: uuid },
    { name: 'includeDeleted', in: 'query', description: 'Include soft-deleted bookings and rooms; true requires scope=report and reports access.', schema: { type: 'boolean', default: false } },
  ],
  'get /hr/meeting-rooms/rooms': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; access is checked by the server.', schema: uuid },
  ],
  'get /meeting-rooms/rooms': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; access is checked by the server.', schema: uuid },
  ],
  'get /recruitment/hire-data': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID. The server enforces caller branch access.', schema: uuid },
  ],
  'get /recruitment/contracts': [
    { name: 'candidateId', in: 'query', schema: uuid },
  ],
  'get /recruitment/offers': [
    { name: 'candidateId', in: 'query', schema: uuid },
    { name: 'offerNumber', in: 'query', schema: { type: 'string', maxLength: 100 } },
  ],
  'get /recruitment/hiring-requests': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID. Caller access is enforced by the server.', schema: uuid },
  ],
  'get /announcements': [
    { name: 'branchId', in: 'query', required: true, description: 'Branch UUID. Non-global users can only query their assigned branch.', schema: uuid },
  ],
  'get /missions/creation-context': [
    { name: 'outsideWork', in: 'query', description: 'Use attendance permissions when true; otherwise mission permissions apply.', schema: { type: 'boolean', default: false } },
    { name: 'branchId', in: 'query', description: 'Optional branch filter; caller access is still enforced.', schema: uuid },
  ],
  'get /documents': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; non-global users are restricted to their assigned branch.', schema: uuid },
  ],
  'get /it/assets/categories': [{ name: 'branchId', in: 'query', required: true, schema: uuid }],
  'get /it/assets/conditions': [{ name: 'branchId', in: 'query', required: true, schema: uuid }],
  'get /it/assets/category-types': [{ name: 'branchId', in: 'query', required: true, schema: uuid }],
  'get /it/management-data': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID. Non-global users may only select their assigned branch.', schema: uuid },
  ],
  'get /tools': [
    { name: 'branchId', in: 'query', description: 'Branch UUID to scope the tool catalogue; branch users are always restricted to their own branch.', schema: uuid },
  ],
  'get /reference/work-locations': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID filter.', schema: uuid },
  ],
  'get /employees/directory': [
    { name: 'search', in: 'query', description: 'Search employee names, identifiers, contact details, role, or department.', schema: { type: 'string', maxLength: 200 } },
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; caller permissions still apply.', schema: uuid },
    { name: 'employeeCode', in: 'query', schema: string },
    { name: 'includeDeleted', in: 'query', schema: { type: 'boolean', default: false } },
  ],
  'get /employees/assets/catalog': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID; caller employee-management scope is enforced.', schema: uuid },
  ],
  'get /recruitment/candidates/search': [
    { name: 'q', in: 'query', required: true, description: 'Candidate name or email search (1–200 characters).', schema: { type: 'string', minLength: 1, maxLength: 200 } },
  ],
  'get /settings/system': [
    { name: 'keys', in: 'query', description: 'Optional comma-separated setting keys, up to 200.', schema: { type: 'string', maxLength: 40199 } },
  ],
  'get /employees/manager-names': [
    { name: 'ids', in: 'query', required: true, description: 'Comma-separated employee UUIDs, up to 500.', schema: { type: 'string', maxLength: 18499 } },
  ],
  'get /analytics/branch': [
    { name: 'branchId', in: 'query', required: true, description: 'Branch UUID to aggregate analytics for; caller must have analytics access to this branch.', schema: uuid },
  ],
  'get /attendance/employees-with-records': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID. Global users can select a branch.', schema: uuid },
    { name: 'startDate', in: 'query', description: 'Optional inclusive start date (YYYY-MM-DD).', schema: date },
    { name: 'endDate', in: 'query', description: 'Optional inclusive end date (YYYY-MM-DD).', schema: date },
    { name: 'limit', in: 'query', description: 'Maximum records returned; defaults to 5000 and supports up to 10000.', schema: { type: 'integer', minimum: 1, maximum: 10000, default: 5000 } },
  ],
  'get /attendance/time-log': [
    { name: 'employeeId', in: 'query', required: true, schema: string },
    { name: 'date', in: 'query', required: true, schema: date },
  ],
  'get /leaves/team': [{ name: 'branchId', in: 'query', schema: uuid }],
  'get /missions': [
    { name: 'employeeId', in: 'query', description: 'Employee UUID or employee_code', schema: string },
    { name: 'status', in: 'query', schema: { type: 'string', enum: ['todo', 'in_progress', 'done', 'cancelled'] } },
    { name: 'is_outside_work', in: 'query', schema: { type: 'string', enum: ['true', 'false', 'any'] } },
  ],
  'get /working-outside': [
    { name: 'employeeId', in: 'query', description: 'Employee UUID or employee_code', schema: string },
    { name: 'work_status', in: 'query', schema: { type: 'string', enum: ['pending', 'checked_in', 'checked_out'] } },
  ],
};

