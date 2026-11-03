type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Route = { method: Method; path: string; tag: string; summary: string; public?: boolean; body?: boolean };

const routes: Route[] = [
<<<<<<< HEAD
=======
  { method: 'get', path: '/organization/work-sites', tag: 'Organization', summary: 'List branch-scoped work sites with auto-checkout settings' },
  { method: 'post', path: '/organization/work-sites', tag: 'Organization', summary: 'Create work sites atomically in authorized branches', body: true },
  { method: 'patch', path: '/organization/work-sites/{id}', tag: 'Organization', summary: 'Edit a work site and optionally copy it to authorized branches', body: true },
  { method: 'put', path: '/organization/work-sites/{id}/default', tag: 'Organization', summary: 'Select the default site within its branch' },
  { method: 'delete', path: '/organization/work-sites/{id}', tag: 'Organization', summary: 'Soft-delete a work site' },
  { method: 'get', path: '/organization/branches', tag: 'Organization', summary: 'List scoped branch summaries with employee counts and profile settings' },
  { method: 'put', path: '/organization/unity-apps/{appId}/access', tag: 'Organization', summary: 'Grant scoped Unity access with a UUID Idempotency-Key', body: true },
  { method: 'delete', path: '/organization/unity-apps/{appId}/access/{accessId}', tag: 'Organization', summary: 'Revoke scoped Unity access with a UUID Idempotency-Key' },
  { method: 'get', path: '/organization/unity-apps', tag: 'Organization', summary: 'List Unity apps and scoped access and activity' },
  { method: 'post', path: '/organization/contract-types', tag: 'Organization', summary: 'Create an contract type', body: true },
  { method: 'patch', path: '/organization/contract-types/{id}', tag: 'Organization', summary: 'Update an contract type', body: true },
  { method: 'delete', path: '/organization/contract-types/{id}', tag: 'Organization', summary: 'Delete an contract type' },
  { method: 'post', path: '/organization/employee-levels', tag: 'Organization', summary: 'Create an employee level', body: true },
  { method: 'patch', path: '/organization/employee-levels/{id}', tag: 'Organization', summary: 'Update an employee level', body: true },
  { method: 'delete', path: '/organization/employee-levels/{id}', tag: 'Organization', summary: 'Delete an employee level' },
  { method: 'get', path: '/reference/employee-types', tag: 'Reference', summary: 'List employee types' },
  { method: 'post', path: '/organization/employee-types', tag: 'Organization', summary: 'Create an employee type', body: true },
  { method: 'patch', path: '/organization/employee-types/{id}', tag: 'Organization', summary: 'Update an employee type', body: true },
  { method: 'delete', path: '/organization/employee-types/{id}', tag: 'Organization', summary: 'Delete an employee type' },
  { method: 'post', path: '/attendance/rebuild-biometric', tag: 'Attendance', summary: 'Rebuild attendance from biometric logs', body: true },
>>>>>>> c1e7d4fb (fix code)
  ...[
    ['post', '/organization/divisions', 'Create a division'], ['patch', '/organization/divisions/{id}', 'Update a division'], ['delete', '/organization/divisions/{id}', 'Delete a division'],
    ['post', '/organization/departments', 'Create a department'], ['patch', '/organization/departments/{id}', 'Update a department'], ['delete', '/organization/departments/{id}', 'Delete a department'],
    ['post', '/organization/positions', 'Create a position'], ['post', '/organization/positions/bulk', 'Import positions'], ['patch', '/organization/positions/{id}', 'Update a position'], ['delete', '/organization/positions/{id}', 'Delete a position'], ['post', '/organization/positions/bulk-delete', 'Delete positions'],
    ['get', '/organization/employee-types', 'List organization employee types'], ['post', '/organization/employee-types', 'Create an employee type'], ['patch', '/organization/employee-types/{id}', 'Update an employee type'], ['delete', '/organization/employee-types/{id}', 'Delete an employee type'],
    ['get', '/organization/employee-levels', 'List organization employee levels'], ['post', '/organization/employee-levels', 'Create an employee level'], ['patch', '/organization/employee-levels/{id}', 'Update an employee level'], ['delete', '/organization/employee-levels/{id}', 'Delete an employee level'],
    ['get', '/organization/contract-types', 'List organization contract types'], ['post', '/organization/contract-types', 'Create a contract type'], ['patch', '/organization/contract-types/{id}', 'Update a contract type'], ['delete', '/organization/contract-types/{id}', 'Delete a contract type'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Organization', body: method === 'post' || method === 'patch' })),
  ...[
    ['post', '/auth/logout', 'Sign out'], ['post', '/auth/forgot-password', 'Request password reset'],
    ['post', '/auth/reset-password', 'Reset password'], ['post', '/auth/password-reset/request', 'Request password reset approval'],
    ['get', '/auth/password-reset/status/{requestId}', 'Get password reset request status'], ['get', '/auth/reset-password/preview/{token}', 'Preview a reset token'],
    ['post', '/auth/otp/send', 'Send a one-time password'], ['post', '/auth/otp/verify', 'Verify a one-time password'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Authentication', public: true, body: method === 'post' })),
  ...[
    ['get', '/auth/me', 'Get the authenticated account'], ['patch', '/auth/me', 'Update account metadata'],
    ['post', '/auth/change-password', 'Change password'], ['post', '/auth/update-password', 'Update password'],
    ['post', '/auth/webauthn/register', 'Register a security key'], ['post', '/auth/webauthn/authenticate', 'Authenticate a security key'],
    ['get', '/auth/admin/users', 'List accounts'], ['post', '/auth/admin/invite', 'Invite a user'],
    ['post', '/auth/admin/phone-user', 'Create a phone user'], ['post', '/auth/admin/roles', 'Manage role assignments'],
    ['get', '/auth/admin/my-role', 'Get current account role'], ['post', '/auth/admin/password-reset-requests', 'Review a password reset request'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Authentication', body: method !== 'get' })),
  ...[
    ['get', '/employees/directory', 'List employee directory'], ['get', '/employees/directory-metadata', 'Get directory metadata'],
    ['get', '/employees/approval-options', 'List approval candidates'], ['get', '/employees/{id}', 'Get an employee'], ['post', '/employees', 'Create an employee'],
    ['post', '/employees/duplicate-check', 'Find employees using an email or phone'], ['patch', '/employees/{id}', 'Update an employee'],
    ['patch', '/employees/{id}/status', 'Update employee status'],
    ['get', '/employees/field-settings', 'List employee field settings'], ['patch', '/employees/field-settings/{id}', 'Update employee field settings'],
    ['get', '/employees/rate-items', 'List employee rate items'], ['post', '/employees/rate-items', 'Create an employee rate item'],
    ['patch', '/employees/rate-items/{id}', 'Update an employee rate item'], ['delete', '/employees/rate-items/{id}', 'Delete an employee rate item'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Employees', body: method === 'post' || method === 'patch' })),
  ...[
    ['post', '/attendance/check-in', 'Check in'], ['post', '/attendance/check-out', 'Check out'],
    ['post', '/attendance/records', 'Create an attendance record'], ['patch', '/attendance/records/{id}', 'Update an attendance record'],
    ['delete', '/attendance/records/{id}', 'Delete an attendance record'], ['get', '/attendance/time-log', 'Get a time log'], ['post', '/attendance/time-log', 'Save a time log'],
    ['get', '/attendance/employees-with-records', 'List attendance records in the authorized scope'],
    ['get', '/attendance/settings/{key}', 'Get an attendance setting'], ['put', '/attendance/settings/{key}', 'Save an attendance setting'],
    ['get', '/attendance/schedule-templates', 'List legacy schedule templates'], ['get', '/attendance/schedule-template-assignments', 'List schedule template assignments'],
    ['put', '/attendance/schedule-templates/{id}/assignments', 'Replace schedule template assignments'], ['delete', '/attendance/schedule-templates/{id}', 'Delete a schedule template'],
    ['get', '/attendance/schedule-matrix', 'Get schedule matrix data for a month'],
<<<<<<< HEAD
    ['get', '/attendance/my-records', 'List own attendance records'], ['get', '/attendance/my-shifts', 'List own shift assignments'],
=======
    ['get', '/attendance/my-records', 'List own attendance records'], ['get', '/attendance/my-shifts', 'List own shift assignments'], ['get', '/attendance/my-site', 'Own site or branch: geofence, hours and grace'],
    ['get', '/attendance/employees-with-records', 'List scoped employees with their attendance records'],
    ['get', '/attendance/terminal/overview', 'Terminal admin: devices, clock locations, employees, branches and recent commands in scope'],
    ['get', '/attendance/terminal/device-identities', 'Phone passkeys registered for check-in, for employees in scope'],
    ['post', '/attendance/terminal/devices', 'Register a terminal'], ['patch', '/attendance/terminal/devices/{id}', 'Update a terminal'],
    ['delete', '/attendance/terminal/devices/{id}', 'Remove a terminal'], ['post', '/attendance/terminal/devices/{id}/ping', 'Mark a terminal online (no network check)'],
    ['post', '/attendance/terminal/devices/{id}/sync-users', 'Queue employee profiles for a terminal'],
    ['post', '/attendance/terminal/devices/{id}/remove-user', 'Queue removal of one device user'],
    ['post', '/attendance/terminal/devices/{id}/enroll-fingerprint', 'Queue fingerprint enrollment for an employee'],
    ['post', '/attendance/terminal/migrate', 'Queue copying users from one terminal to another'],
    ['post', '/attendance/terminal/auto-assign-pins', 'Assign Device User IDs to employees without one'],
    ['patch', '/attendance/terminal/employees/{id}/device-user-id', 'Set an employee Device User ID (unique)'],
>>>>>>> c1e7d4fb (fix code)
    ['get', '/attendance/overtime', 'List visible overtime records'], ['post', '/attendance/overtime', 'Create an overtime request'],
    ['patch', '/attendance/overtime/{id}/status', 'Approve or reject an overtime request'], ['delete', '/attendance/overtime/{id}', 'Delete an overtime request'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Attendance', body: method === 'post' || method === 'patch' || method === 'put' })),
  ...[
    ['get', '/attendance/time-requests', 'List time requests visible to the authenticated user'],
    ['post', '/attendance/time-requests', 'Create a time request'],
    ['post', '/attendance/time-requests/{id}/approve', 'Approve a pending request and synchronize attendance'],
    ['post', '/attendance/time-requests/{id}/reject', 'Reject a pending time request'],
    ['delete', '/attendance/time-requests/{id}', 'Soft-delete a time request'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Attendance', body: method === 'post' })),
  ...[
    ['get', '/leaves', 'List visible leave requests'], ['get', '/leaves/team', 'Get leave team and manager'],
    ['post', '/leaves', 'Create a leave request'], ['post', '/leaves/bulk-delete', 'Delete leave requests'], ['post', '/leaves/bulk-approve', 'Approve pending leave requests'],
    ['post', '/leaves/{id}/cancel', 'Cancel a leave request'], ['delete', '/leaves/{id}', 'Delete a leave request'],
    ['post', '/leaves/apply', 'Submit a leave request'], ['patch', '/leaves/{id}/approve', 'Legacy approval endpoint (unavailable)'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Leave', body: method === 'post' })),
  ...[
    ['get', '/holidays/employee-count', 'Count employees in scope'], ['post', '/holidays/types/defaults', 'Create default holiday types'],
    ['put', '/holidays/types/{id}', 'Update a holiday type'], ['delete', '/holidays/types/{id}', 'Delete a holiday type'],
    ['put', '/holidays/sync', 'Synchronize holidays'], ['post', '/holidays/copy-year', 'Copy holidays to a year'],
    ['delete', '/holidays/year/{year}', 'Delete holidays for a year'], ['put', '/holidays/{id}', 'Update a holiday'], ['delete', '/holidays/{id}', 'Delete a holiday'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Holidays', body: method === 'put' || method === 'post' })),
  ...[
    ['get', '/reference/leave-hr-reviewers', 'Get leave HR reviewers'], ['put', '/reference/leave-hr-reviewers', 'Set leave HR reviewers'],
    ['get', '/reference/my-role-branch', 'Get the current role branch'], ['get', '/reference/my-role', 'Get the current role'],
    ['get', '/reference/biometric-devices', 'List biometric devices'],
    ['post', '/reference/resolve-user-ids', 'Resolve user IDs'],
    ['get', '/reference/branches', 'List branches'], ['get', '/reference/work-locations', 'List work locations'],
    ['get', '/reference/departments', 'List departments'], ['get', '/reference/positions', 'List positions'], ['get', '/reference/divisions', 'List divisions'],
    ['get', '/reference/employee-types', 'List employee types'], ['get', '/reference/employee-levels', 'List employee levels'], ['get', '/reference/contract-types', 'List contract types'], ['get', '/reference/job-statuses', 'List job statuses'],
    ['get', '/reference/leave-types/settings', 'List all leave type settings'], ['put', '/reference/leave-types', 'Save a leave type'],
    ['get', '/reference/leave-type-policies', 'List leave type default days'], ['get', '/reference/leave-entitlement-rules', 'List leave entitlement rules'], ['put', '/reference/leave-entitlement-rules', 'Save a leave entitlement rule'],
    ['patch', '/reference/leave-entitlement-rules/{id}/toggle', 'Toggle a leave entitlement rule'], ['delete', '/reference/leave-entitlement-rules/{id}', 'Delete a leave entitlement rule'],
    ['get', '/reference/leave-types', 'List leave types'], ['delete', '/reference/leave-types/{id}', 'Disable a leave type'],
    ['get', '/reference/leave-approval-flows', 'List leave approval flows'], ['put', '/reference/leave-approval-flows', 'Save a leave approval flow'],
    ['get', '/reference/leave-approval-groups', 'List leave approval groups'], ['put', '/reference/leave-approval-groups', 'Save a leave approval group'],
    ['delete', '/reference/leave-approval-groups/{id}', 'Delete a leave approval group'], ['get', '/reference/holidays', 'List reference holidays'],
    ['get', '/reference/shifts', 'List shifts'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Reference', body: method === 'post' || method === 'put' || method === 'patch' })),
  ...[
    ['get', '/reference/managed-shifts', 'List shifts'], ['post', '/reference/managed-shifts', 'Create shift'],
    ['patch', '/reference/managed-shifts/{shiftId}', 'Update shift'], ['delete', '/reference/managed-shifts/{shiftId}', 'Delete shift'],
    ['post', '/reference/managed-shifts/bulk-delete', 'Delete selected shifts'], ['post', '/reference/managed-shifts/copy-week', 'Copy shifts to next week'],
    ['post', '/reference/managed-shifts/{shiftId}/assignments', 'Assign employees to a shift'], ['delete', '/reference/managed-shifts/assignments/{assignmentId}', 'Remove a shift assignment'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Time & Attendance — Shifts', body: method === 'post' || method === 'patch' })),
  ...[
    ['post', '/settings/smtp/test', 'Send a test email'], ['post', '/settings/smtp/send-invite', 'Send an invitation email'],
    ['get', '/settings/cache/status', 'Get cache status'], ['post', '/settings/cache/toggle', 'Toggle cache'],
    ['post', '/settings/cache/clear', 'Clear cache'], ['post', '/settings/cache/benchmark', 'Benchmark cache'],
    ['get', '/settings/cache/config', 'Get cache configuration'], ['post', '/settings/cache/test-connection', 'Test cache connection'],
    ['post', '/settings/cache/update-config', 'Update cache configuration'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Settings', body: method === 'post' })),
  { method: 'get', path: '/dashboard/company', tag: 'Dashboard', summary: 'Get company dashboard data' },
  { method: 'get', path: '/onboarding/requests/{id}/activity', tag: 'Onboarding', summary: 'Get onboarding request activity' },
  { method: 'get', path: '/hr/movements/legacy', tag: 'HR', summary: 'List legacy movement entries' },
  { method: 'get', path: '/hr/complaints', tag: 'HR', summary: 'List complaints and suggestions' },
  { method: 'post', path: '/hr/complaints', tag: 'HR', summary: 'Submit a complaint or suggestion', body: true },
  { method: 'patch', path: '/hr/complaints/{id}', tag: 'HR', summary: 'Update a complaint or suggestion', body: true },
  { method: 'delete', path: '/hr/complaints/{id}', tag: 'HR', summary: 'Delete a complaint or suggestion' },
  ...(['/onboarding/requests', '/onboarding/documents', '/onboarding/checklist-tasks', '/offboarding/requests', '/offboarding/tasks', '/payroll/records', '/payroll/branch-policies', '/payroll/runs', '/payroll/approvals', '/finance/expenses', '/finance/branch-policies', '/benefits/plans', '/benefits/enrollments', '/work-logs', '/hr/movements', '/hr/exits', '/hr/exit-types', '/hr/exit-reason-types', '/hr/training/courses', '/hr/training/enrollments', '/hr/disciplinary/records', '/hr/disciplinary/warning-types', '/hr/performance/goals', '/hr/performance/reviews'] as const).flatMap((base) => [
    { method: 'get' as Method, path: base, tag: 'Onboarding', summary: `List ${base}` },
    { method: 'post' as Method, path: base, tag: 'Onboarding', summary: `Create in ${base}`, body: true },
    { method: 'get' as Method, path: `${base}/{id}`, tag: 'Onboarding', summary: `Get from ${base}` },
    { method: 'patch' as Method, path: `${base}/{id}`, tag: 'Onboarding', summary: `Update in ${base}`, body: true },
    { method: 'delete' as Method, path: `${base}/{id}`, tag: 'Onboarding', summary: `Delete from ${base}` },
  ]),
  ...[
    ['get', '/recruitment/jd-templates', 'List job description templates'], ['post', '/recruitment/jd-templates', 'Create a job description template'],
    ['patch', '/recruitment/jd-templates/{id}', 'Update a job description template'], ['delete', '/recruitment/jd-templates/{id}', 'Delete a job description template'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Recruitment', body: method === 'post' || method === 'patch' })),
  { method: 'get', path: '/public/info', tag: 'Public', summary: 'Get public information', public: true },
  { method: 'post', path: '/public/contact', tag: 'Public', summary: 'Submit a contact request', public: true, body: true },
  ...[
    ['get', '/iclock/cdata', 'Device data request'], ['post', '/iclock/cdata', 'Device data upload'],
    ['get', '/iclock/getrequest', 'Get pending device command'], ['post', '/iclock/devicecmd', 'Receive device command result'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Biometric devices', public: true })),
<<<<<<< HEAD
  ...[
    ['get', '/terminal/dashboard', 'Get terminal dashboard data'],
    ['get', '/terminal/device-identifications', 'List registered device identifications'],
    ['post', '/terminal/locations', 'Create a clock location'], ['patch', '/terminal/locations/{id}', 'Update a clock location'], ['delete', '/terminal/locations/{id}', 'Delete a clock location'],
    ['post', '/terminal/devices', 'Register a terminal'], ['patch', '/terminal/devices/{id}', 'Update a terminal'], ['delete', '/terminal/devices/{id}', 'Delete a terminal'],
    ['post', '/terminal/devices/{id}/ping', 'Record a terminal connectivity check'],
    ['post', '/terminal/devices/{id}/sync-employees', 'Push employees to a terminal device'],
    ['post', '/terminal/commands', 'Queue biometric terminal commands'],
    ['patch', '/terminal/employees/{id}/biometric-pin', 'Set an employee biometric PIN'],
    ['patch', '/terminal/employees/{id}/device-user-id', 'Set an employee device user ID'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Terminal administration', body: method === 'post' || method === 'patch' })),
  ...[
    ['get', '/auth/admin/app-roles', 'List app roles and permissions'],
    ['post', '/auth/admin/app-roles', 'Create an app role'],
    ['patch', '/auth/admin/app-roles/{id}', 'Update an app role and allowed modules'],
    ['delete', '/auth/admin/app-roles/{id}', 'Delete an app role'],
    ['get', '/auth/admin/assignments', 'List role assignments'],
    ['get', '/auth/admin/password-reset-requests', 'List password reset requests'],
    ['delete', '/auth/admin/password-reset-requests/{id}', 'Delete a password reset request'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Auth admin', body: method === 'post' || method === 'patch' })),
  { method: 'get' as Method, path: '/missions/types', tag: 'Missions', summary: 'Get mission types' },
  { method: 'put' as Method, path: '/missions/types', tag: 'Missions', summary: 'Save mission types', body: true },
=======
  // -- Missions
>>>>>>> c1e7d4fb (fix code)
  { method: 'get' as Method, path: '/missions', tag: 'Missions', summary: 'List missions' },
  { method: 'post' as Method, path: '/missions', tag: 'Missions', summary: 'Create a mission', body: true },
  { method: 'get' as Method, path: '/missions/{id}', tag: 'Missions', summary: 'Get a mission' },
  { method: 'get' as Method, path: '/missions/{id}/comments', tag: 'Missions', summary: 'Get mission comments' },
  { method: 'post' as Method, path: '/missions/{id}/comments', tag: 'Missions', summary: 'Add mission comment', body: true },
  { method: 'patch' as Method, path: '/missions/{id}', tag: 'Missions', summary: 'Update a mission', body: true },
  { method: 'delete' as Method, path: '/missions/{id}', tag: 'Missions', summary: 'Delete a mission' },
  { method: 'get' as Method, path: '/working-outside', tag: 'Working Outside', summary: 'List working outside records' },
  { method: 'post' as Method, path: '/working-outside/check-in', tag: 'Working Outside', summary: 'GPS check-in for working outside', body: true },
  { method: 'post' as Method, path: '/working-outside/check-out', tag: 'Working Outside', summary: 'GPS check-out for working outside', body: true },
  { method: 'delete' as Method, path: '/working-outside/{id}', tag: 'Working Outside', summary: 'Delete working outside record' },
  ...[
    ['get', '/hr/meeting-rooms/rooms', 'List meeting rooms'],
    ['post', '/hr/meeting-rooms/rooms', 'Create a meeting room'],
    ['patch', '/hr/meeting-rooms/rooms/{roomId}', 'Update a meeting room'],
    ['delete', '/hr/meeting-rooms/rooms/{roomId}', 'Delete a meeting room'],
    ['get', '/hr/meeting-rooms/bookings', 'List meeting room bookings'],
    ['post', '/hr/meeting-rooms/bookings', 'Create a meeting room booking'],
    ['patch', '/hr/meeting-rooms/bookings/{bookingId}', 'Update a meeting room booking'],
    ['post', '/hr/meeting-rooms/bookings/{bookingId}/cancel', 'Cancel a meeting room booking'],
    ['post', '/hr/meeting-rooms/bookings/{bookingId}/decision', 'Approve or reject a meeting room booking'],
    ['get', '/hr/meeting-rooms/training/{courseId}/attendees', 'Get training attendees for a meeting room'],
    ['get', '/meeting-rooms/rooms', 'List meeting rooms (alias)'],
    ['post', '/meeting-rooms/rooms', 'Create a meeting room (alias)'],
    ['patch', '/meeting-rooms/rooms/{roomId}', 'Update a meeting room (alias)'],
    ['delete', '/meeting-rooms/rooms/{roomId}', 'Delete a meeting room (alias)'],
    ['get', '/meeting-rooms/bookings', 'List meeting room bookings (alias)'],
    ['post', '/meeting-rooms/bookings', 'Create a meeting room booking (alias)'],
    ['patch', '/meeting-rooms/bookings/{bookingId}', 'Update a meeting room booking (alias)'],
    ['post', '/meeting-rooms/bookings/{bookingId}/cancel', 'Cancel a meeting room booking (alias)'],
    ['post', '/meeting-rooms/bookings/{bookingId}/decision', 'Approve or reject a meeting room booking (alias)'],
    ['get', '/meeting-rooms/training/{courseId}/attendees', 'Get training attendees for a meeting room (alias)'],
  ].map(([method, path, summary]) => ({ method: method as Method, path, summary, tag: 'Meeting Rooms', body: method === 'post' || method === 'patch' })),
  { method: 'get' as Method, path: '/hr/training/rooms', tag: 'Training', summary: 'List training rooms' },
  { method: 'get' as Method, path: '/hr/training/rooms/{roomId}/schedule', tag: 'Training', summary: 'Get training room schedule' },
  { method: 'put' as Method, path: '/hr/training/courses/{courseId}/room-booking', tag: 'Training', summary: 'Set training course room booking', body: true },
  { method: 'delete' as Method, path: '/hr/training/courses/{courseId}/room-booking', tag: 'Training', summary: 'Delete training course room booking' },
];

const string = { type: 'string' };
const uuid = { type: 'string', format: 'uuid' };
const date = { type: 'string', format: 'date' };
const objectBody = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object', properties, ...(required.length ? { required } : {}),
});
const workSiteProperties: Record<string, unknown> = {
  branch_id: uuid, name: { type: 'string', minLength: 1, maxLength: 200 },
  ...Object.fromEntries(Object.entries({ description: 2000, site_type: 100, address: 2000, city: 200, province: 200, postal_code: 50, country: 200, phone_number: 100 }).map(([key, maxLength]) => [key, { type: 'string', maxLength, nullable: true }])),
  email: { type: 'string', format: 'email', maxLength: 320, nullable: true },
  website: { type: 'string', format: 'uri', pattern: '^https?://', maxLength: 2000, nullable: true },
  status: { type: 'string', enum: ['active', 'disabled'] },
  latitude: { type: 'number', minimum: -90, maximum: 90, nullable: true }, longitude: { type: 'number', minimum: -180, maximum: 180, nullable: true },
  geofence_radius_m: { type: 'integer', minimum: 1, maximum: 100000 },
  late_grace_minutes: { type: 'integer', minimum: 0, maximum: 1440 }, early_leave_grace_minutes: { type: 'integer', minimum: 0, maximum: 1440 },
  ...Object.fromEntries(['work_start_time', 'work_end_time', 'break_start_time', 'break_end_time', 'morning_check_in_start', 'morning_check_in_end', 'morning_check_out_start', 'morning_check_out_end', 'afternoon_check_in_start', 'afternoon_check_in_end', 'afternoon_check_out_start', 'afternoon_check_out_end', 'auto_checkout_time'].map((key) => [key, { type: 'string', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$' }])),
  is_four_punch_enabled: { type: 'boolean' }, is_auto_checkout_enabled: { type: 'boolean' },
  additional_branch_ids: { type: 'array', maxItems: 25, items: uuid },
};
const requestSchemas: Record<string, unknown> = {
<<<<<<< HEAD
=======
  'post /organization/work-sites': { ...objectBody(workSiteProperties, ['branch_id', 'name']), additionalProperties: false },
  'patch /organization/work-sites/{id}': { ...objectBody(workSiteProperties), minProperties: 1, additionalProperties: false },
  'put /organization/unity-apps/{appId}/access': objectBody({ employee_ids: { type: 'array', minItems: 1, maxItems: 100, items: uuid }, access_level: { type: 'string', enum: ['user', 'admin', 'viewer'] } }, ['employee_ids', 'access_level']),
  'post /tasks': objectBody({ title: { type: 'string', minLength: 1, maxLength: 300 }, description: { type: 'string', nullable: true }, assigned_to: uuid, status: { type: 'string', enum: ['todo', 'in_progress', 'blocked', 'done'] }, priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] }, due_date: { ...date, nullable: true }, is_outside_work: { type: 'boolean' }, work_address: { type: 'string', nullable: true }, work_lat: { type: 'number', minimum: -90, maximum: 90, nullable: true }, work_lng: { type: 'number', minimum: -180, maximum: 180, nullable: true }, work_accuracy_m: { type: 'integer', minimum: 0, maximum: 100000, nullable: true } }, ['title', 'assigned_to']),
  'post /tasks/{taskId}/outside-work': objectBody({ mode: { type: 'string', enum: ['check_in', 'check_out'] }, location: { type: 'object', nullable: true, properties: { lat: { type: 'number', minimum: -90, maximum: 90 }, lng: { type: 'number', minimum: -180, maximum: 180 }, accuracy: { type: 'number', minimum: 0, maximum: 100000, nullable: true }, address: { type: 'string', nullable: true } } }, mediaItems: { type: 'array', maxItems: 10, items: { type: 'object', required: ['url', 'type', 'name'], properties: { url: { type: 'string', format: 'uri' }, type: { type: 'string', enum: ['image', 'video'] }, name: { type: 'string' } } } } }, ['mode']),
  'patch /tasks/{taskId}/status': objectBody({ status: { type: 'string', enum: ['todo', 'in_progress', 'blocked', 'done'] } }, ['status']),
  'patch /tasks/{taskId}': objectBody({ title: { type: 'string', minLength: 1, maxLength: 300 }, description: { type: 'string', nullable: true }, assigned_to: uuid, status: { type: 'string', enum: ['todo', 'in_progress', 'blocked', 'done'] }, priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] }, due_date: { ...date, nullable: true }, is_outside_work: { type: 'boolean' }, work_address: { type: 'string', nullable: true }, work_lat: { type: 'number', minimum: -90, maximum: 90, nullable: true }, work_lng: { type: 'number', minimum: -180, maximum: 180, nullable: true }, work_accuracy_m: { type: 'integer', minimum: 0, maximum: 100000, nullable: true } }),
  'post /organization/contract-types': objectBody({ name: string, term: { type: 'string', enum: ['None', 'Probation', 'FDC', 'UDC'] }, period_months: { type: 'integer', minimum: 0, maximum: 2147483647, nullable: true }, alert_days_before: { type: 'integer', minimum: 0, maximum: 2147483647 }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0, maximum: 100000 } }, ['name', 'term', 'period_months', 'alert_days_before', 'status', 'sort_order']),
  'patch /organization/contract-types/{id}': objectBody({ name: string, term: { type: 'string', enum: ['None', 'Probation', 'FDC', 'UDC'] }, period_months: { type: 'integer', minimum: 0, maximum: 2147483647, nullable: true }, alert_days_before: { type: 'integer', minimum: 0, maximum: 2147483647 }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0, maximum: 100000 } }),
  'post /organization/employee-levels': objectBody({ name: string, remark: { ...string, nullable: true, maxLength: 2000 }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0, maximum: 100000 } }, ['name', 'remark', 'status', 'sort_order']),
  'patch /organization/employee-levels/{id}': objectBody({ name: string, remark: { ...string, nullable: true, maxLength: 2000 }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0, maximum: 100000 } }),
  'post /organization/employee-types': objectBody({ name: string, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0, maximum: 100000 } }, ['name', 'status', 'sort_order']),
  'patch /organization/employee-types/{id}': objectBody({ name: string, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0, maximum: 100000 } }),
  'post /attendance/rebuild-biometric': objectBody({ employeeId: uuid, month: string }, ['employeeId', 'month']),
>>>>>>> c1e7d4fb (fix code)
  'post /organization/divisions': objectBody({ name: string, code: { ...string, nullable: true }, head_of_division_id: { ...uuid, nullable: true }, head_of_division_name: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] } }, ['name', 'code', 'head_of_division_id', 'head_of_division_name', 'status']),
  'patch /organization/divisions/{id}': objectBody({ name: string, code: { ...string, nullable: true }, head_of_division_id: { ...uuid, nullable: true }, head_of_division_name: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] } }),
  'post /organization/departments': objectBody({ name: string, parent_department_id: { ...uuid, nullable: true }, parent_department_name: { ...string, nullable: true }, head_of_department_id: { ...uuid, nullable: true }, head_of_department_name: { ...string, nullable: true }, sort_order: { type: 'integer', minimum: 0 }, status: { type: 'string', enum: ['active', 'disabled'] } }, ['name', 'parent_department_id', 'parent_department_name', 'head_of_department_id', 'head_of_department_name', 'sort_order', 'status']),
  'patch /organization/departments/{id}': objectBody({ name: string, parent_department_id: { ...uuid, nullable: true }, parent_department_name: { ...string, nullable: true }, head_of_department_id: { ...uuid, nullable: true }, head_of_department_name: { ...string, nullable: true }, sort_order: { type: 'integer', minimum: 0 }, status: { type: 'string', enum: ['active', 'disabled'] } }),
  'post /organization/positions': objectBody({ name: string, tax_position: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }, ['name', 'tax_position', 'status', 'sort_order']),
  'post /organization/positions/bulk': objectBody({ positions: { type: 'array', minItems: 1, maxItems: 100, items: objectBody({ name: string, tax_position: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }, ['name', 'tax_position', 'status', 'sort_order']) } }, ['positions']),
  'patch /organization/positions/{id}': objectBody({ name: string, tax_position: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }),
  'post /organization/positions/bulk-delete': objectBody({ ids: { type: 'array', minItems: 1, maxItems: 100, items: uuid } }, ['ids']),
  'post /organization/employee-types': objectBody({ name: string, remark: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }, ['name']),
  'patch /organization/employee-types/{id}': objectBody({ name: string, remark: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }),
  'post /organization/employee-levels': objectBody({ name: string, remark: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }, ['name']),
  'patch /organization/employee-levels/{id}': objectBody({ name: string, remark: { ...string, nullable: true }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }),
  'post /organization/contract-types': objectBody({ name: string, term: { type: 'string', enum: ['None', 'Probation', 'FDC', 'UDC'] }, period_months: { type: 'integer', minimum: 0, nullable: true }, alert_days_before: { type: 'integer', minimum: 0 }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }, ['name']),
  'patch /organization/contract-types/{id}': objectBody({ name: string, term: { type: 'string', enum: ['None', 'Probation', 'FDC', 'UDC'] }, period_months: { type: 'integer', minimum: 0, nullable: true }, alert_days_before: { type: 'integer', minimum: 0 }, status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0 } }),
  'post /auth/logout': objectBody({ refreshToken: string }),
  'post /auth/forgot-password': objectBody({ email: { type: 'string', format: 'email' } }, ['email']),
  'post /auth/reset-password': objectBody({ token: string, newPassword: { type: 'string', minLength: 6 } }, ['token', 'newPassword']),
  'post /auth/password-reset/request': objectBody({ identifier: string, companyHp: string, honeypot: string, website: string }, ['identifier']),
  'post /auth/otp/send': objectBody({ identifier: string }, ['identifier']),
  'post /auth/otp/verify': objectBody({ identifier: string, otp: string }, ['identifier', 'otp']),
  'patch /auth/me': objectBody({ metadata: { type: 'object', additionalProperties: true } }, ['metadata']),
  'post /auth/change-password': objectBody({ currentPassword: string, newPassword: { type: 'string', minLength: 6 } }, ['currentPassword', 'newPassword']),
  'post /auth/update-password': objectBody({ currentPassword: string, newPassword: { type: 'string', minLength: 6 } }, ['currentPassword', 'newPassword']),
  'post /auth/webauthn/register': objectBody({ step: { type: 'string', enum: ['options', 'verify'] }, rpID: string, origin: string, response: {}, deviceLabel: string }, ['step', 'rpID']),
  'post /auth/webauthn/authenticate': objectBody({ step: { type: 'string', enum: ['options', 'verify'] }, rpID: string, origin: string, response: {}, deviceLabel: string }, ['step', 'rpID']),
  'post /auth/admin/invite': objectBody({ email: { type: 'string', format: 'email' }, displayName: { type: 'string', nullable: true }, roleId: { oneOf: [{ type: 'string' }, { type: 'number' }], nullable: true }, redirectTo: string }, ['email']),
  'post /auth/admin/phone-user': objectBody({ employeeId: string, phone: string, password: string, displayName: string, roleId: { oneOf: [{ type: 'string' }, { type: 'number' }], nullable: true }, sendInvite: { type: 'boolean' }, redirectTo: string }, ['phone']),
  'post /auth/admin/roles': objectBody({ action: { type: 'string', enum: ['list_deleted_users', 'update_role', 'delete_assignment', 'restore_assignment', 'delete_user_forever'] }, assignmentId: {}, roleId: {}, email: { type: 'string', nullable: true }, displayName: { type: 'string', nullable: true } }, ['action']),
  'post /auth/admin/password-reset-requests': objectBody({ requestId: string, action: { type: 'string', enum: ['approve', 'reject'] }, note: string, redirectTo: string }, ['requestId', 'action']),
  'post /employees': objectBody({ employeeCode: string, firstName: string, lastName: string, email: { type: 'string', format: 'email' }, phone: string, role: { type: 'string', enum: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'HR_MANAGER', 'LINE_MANAGER', 'STAFF'] }, branchId: uuid, departmentId: uuid }, ['employeeCode', 'firstName', 'lastName']),
  'patch /employees/{id}/status': objectBody({ status: { type: 'string', enum: ['active', 'inactive', 'suspended'] } }, ['status']),
  'patch /employees/field-settings/{id}': objectBody({ is_required: { type: 'boolean' }, is_enabled: { type: 'boolean' } }),
  'post /employees/rate-items': objectBody({ name: string, default_amount: { type: 'number', minimum: 0 }, remark: string, status: { type: 'string', enum: ['active', 'inactive'] }, display_order: { type: 'integer', minimum: 0 } }, ['name', 'default_amount', 'remark', 'status', 'display_order']),
  'patch /employees/rate-items/{id}': objectBody({ name: string, default_amount: { type: 'number', minimum: 0 }, remark: string, status: { type: 'string', enum: ['active', 'inactive'] }, display_order: { type: 'integer', minimum: 0 } }),
  'post /attendance/check-in': objectBody({ latitude: { type: 'number' }, longitude: { type: 'number' }, notes: { type: 'string', maxLength: 255 } }),
  'post /attendance/check-out': objectBody({ latitude: { type: 'number' }, longitude: { type: 'number' }, notes: { type: 'string', maxLength: 255 } }),
  'post /attendance/time-log': objectBody({ employeeId: uuid, date, logType: { type: 'string', enum: ['in', 'out'] }, time24h: { type: 'string', example: '09:00' }, branchId: { ...uuid, nullable: true }, workLocationId: { ...uuid, nullable: true }, status: { type: 'string', enum: ['ontime', 'late'] }, lateMinutes: { type: 'integer', minimum: 0 }, notes: { type: 'string', nullable: true, maxLength: 2000 } }, ['employeeId', 'date', 'logType', 'time24h']),
  'post /leaves/apply': objectBody({ leaveTypeId: uuid, startDate: date, endDate: date, days: { type: 'number', exclusiveMinimum: 0 }, reason: { type: 'string', maxLength: 500 } }, ['leaveTypeId', 'startDate', 'endDate', 'days']),
  'put /reference/leave-hr-reviewers': objectBody({ ids: { type: 'array', items: string, maxItems: 100 }, names: { type: 'array', items: string, maxItems: 100 } }, ['ids', 'names']),
<<<<<<< HEAD
  'post /terminal/locations': objectBody({ name: string, branch_id: uuid, address: { ...string, nullable: true }, city: { ...string, nullable: true }, site_type: string, status: string, latitude: { type: 'number', nullable: true }, longitude: { type: 'number', nullable: true }, geofence_radius_m: { type: 'integer', minimum: 1 } }, ['name', 'branch_id']),
  'patch /terminal/locations/{id}': objectBody({ name: string, branch_id: uuid, address: { ...string, nullable: true }, city: { ...string, nullable: true }, site_type: string, status: string, latitude: { type: 'number', nullable: true }, longitude: { type: 'number', nullable: true }, geofence_radius_m: { type: 'integer', minimum: 1 } }),
  'post /terminal/devices': objectBody({ branch_id: { ...uuid, nullable: true }, work_location_id: { ...uuid, nullable: true }, device_name: string, device_serial: string, device_ip: { ...string, nullable: true }, device_port: { type: 'integer', minimum: 1, maximum: 65535 }, device_model: { ...string, nullable: true }, status: string }, ['device_name', 'device_serial', 'device_port']),
  'patch /terminal/devices/{id}': objectBody({ branch_id: { ...uuid, nullable: true }, work_location_id: { ...uuid, nullable: true }, device_name: string, device_serial: string, device_ip: { ...string, nullable: true }, device_port: { type: 'integer', minimum: 1, maximum: 65535 }, device_model: { ...string, nullable: true }, status: string, user_count: { type: 'integer', minimum: 0 } }),
  'post /terminal/devices/{id}/sync-employees': objectBody({ employeeIds: { type: 'array', minItems: 1, maxItems: 500, items: uuid } }, ['employeeIds']),
  'post /terminal/commands': objectBody({ commands: { type: 'array', minItems: 1, maxItems: 1000, items: objectBody({ device_serial: string, command: string }, ['device_serial', 'command']) } }, ['commands']),
  'patch /terminal/employees/{id}/biometric-pin': objectBody({ biometric_user_id: { type: 'string', pattern: '^\\d{1,14}$', nullable: true } }, ['biometric_user_id']),
  'patch /terminal/employees/{id}/device-user-id': objectBody({ biometric_user_id: { type: 'string', pattern: '^\\d{1,14}$', nullable: true } }, ['biometric_user_id']),
  'post /auth/admin/app-roles': objectBody({ name: string, description: { ...string, nullable: true }, color: { ...string, nullable: true }, is_admin: { type: 'boolean' }, allowed_modules: { type: 'array', items: string } }, ['name']),
  'patch /auth/admin/app-roles/{id}': objectBody({ name: string, description: { ...string, nullable: true }, color: { ...string, nullable: true }, is_admin: { type: 'boolean' }, allowed_modules: { type: 'array', items: string } }),
=======
  // Missions
>>>>>>> c1e7d4fb (fix code)
  'post /missions': objectBody({ assigned_to: { type: 'string', description: 'Employee code (e.g. EMP-001) or UUID' }, assigned_by: { type: 'string', description: 'Employee code or UUID (optional)', nullable: true }, title: string, description: { ...string, nullable: true }, status: { type: 'string', enum: ['todo', 'in_progress', 'done', 'cancelled'] }, priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] }, due_date: { ...date, nullable: true }, is_outside_work: { type: 'boolean' } }, ['assigned_to', 'title']),
  'patch /missions/{id}': objectBody({ title: string, description: { ...string, nullable: true }, status: { type: 'string', enum: ['todo', 'in_progress', 'done', 'cancelled'] }, priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] }, due_date: { ...date, nullable: true }, completed_at: { type: 'string', format: 'date-time', nullable: true }, is_outside_work: { type: 'boolean' } }),
  'post /working-outside/check-in': objectBody({ record_id: { ...uuid, description: 'Record UUID (optional if employee_code provided)' }, employee_code: { type: 'string', description: 'Employee code (e.g. EMP-001) to check in directly' }, latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 }, accuracy_m: { type: 'integer', minimum: 0, nullable: true }, address: { ...string, nullable: true }, image_url: { type: 'string', format: 'uri', nullable: true }, media_urls: { type: 'array', items: { type: 'string', format: 'uri' }, maxItems: 20, nullable: true } }, ['latitude', 'longitude']),
  'post /working-outside/check-out': objectBody({ record_id: { ...uuid, description: 'Record UUID (optional if employee_code provided)' }, employee_code: { type: 'string', description: 'Employee code (e.g. EMP-001) to check out directly' }, latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 }, accuracy_m: { type: 'integer', minimum: 0, nullable: true }, address: { ...string, nullable: true }, image_url: { type: 'string', format: 'uri', nullable: true }, media_urls: { type: 'array', items: { type: 'string', format: 'uri' }, maxItems: 20, nullable: true } }, ['latitude', 'longitude']),
  'post /hr/meeting-rooms/rooms': objectBody({ name: string, capacity: { type: 'integer', minimum: 1, nullable: true }, floor: { type: 'integer', minimum: 0 }, color: string, amenities: { type: 'array', items: string }, branch_id: { ...uuid, nullable: true }, image_url: { type: 'string', format: 'uri', nullable: true } }, ['name', 'floor', 'color', 'amenities']),
  'patch /hr/meeting-rooms/rooms/{roomId}': objectBody({ name: string, capacity: { type: 'integer', minimum: 1, nullable: true }, floor: { type: 'integer', minimum: 0 }, color: string, amenities: { type: 'array', items: string }, branch_id: { ...uuid, nullable: true }, image_url: { type: 'string', format: 'uri', nullable: true } }),
  'post /hr/meeting-rooms/bookings': objectBody({ room_id: uuid, title: string, date, start_time: string, end_time: string, attendees_count: { type: 'integer', minimum: 1 }, special_requirements: { ...string, nullable: true }, refreshments: { ...string, nullable: true } }, ['room_id', 'title', 'date', 'start_time', 'end_time', 'attendees_count']),
  'patch /hr/meeting-rooms/bookings/{bookingId}': objectBody({ title: string, date, start_time: string, end_time: string, attendees_count: { type: 'integer', minimum: 1 }, special_requirements: { ...string, nullable: true }, refreshments: { ...string, nullable: true } }),
  'post /hr/meeting-rooms/bookings/{bookingId}/cancel': objectBody({ reason: string }),
  'post /hr/meeting-rooms/bookings/{bookingId}/decision': objectBody({ status: { type: 'string', enum: ['approved', 'rejected', 'cancelled'] }, reason: { ...string, nullable: true }, approval_notes: { ...string, nullable: true } }, ['status']),
  'post /meeting-rooms/rooms': objectBody({ name: string, capacity: { type: 'integer', minimum: 1, nullable: true }, floor: { type: 'integer', minimum: 0 }, color: string, amenities: { type: 'array', items: string }, branch_id: { ...uuid, nullable: true }, image_url: { type: 'string', format: 'uri', nullable: true } }, ['name', 'floor', 'color', 'amenities']),
  'patch /meeting-rooms/rooms/{roomId}': objectBody({ name: string, capacity: { type: 'integer', minimum: 1, nullable: true }, floor: { type: 'integer', minimum: 0 }, color: string, amenities: { type: 'array', items: string }, branch_id: { ...uuid, nullable: true }, image_url: { type: 'string', format: 'uri', nullable: true } }),
  'post /meeting-rooms/bookings': objectBody({ room_id: uuid, title: string, date, start_time: string, end_time: string, attendees_count: { type: 'integer', minimum: 1 }, special_requirements: { ...string, nullable: true }, refreshments: { ...string, nullable: true } }, ['room_id', 'title', 'date', 'start_time', 'end_time', 'attendees_count']),
  'patch /meeting-rooms/bookings/{bookingId}': objectBody({ title: string, date, start_time: string, end_time: string, attendees_count: { type: 'integer', minimum: 1 }, special_requirements: { ...string, nullable: true }, refreshments: { ...string, nullable: true } }),
  'post /meeting-rooms/bookings/{bookingId}/cancel': objectBody({ reason: string }),
  'post /meeting-rooms/bookings/{bookingId}/decision': objectBody({ status: { type: 'string', enum: ['approved', 'rejected', 'cancelled'] }, reason: { ...string, nullable: true }, approval_notes: { ...string, nullable: true } }, ['status']),
};

const queryParameters: Record<string, Array<Record<string, unknown>>> = {
<<<<<<< HEAD
  'get /attendance/employees-with-records': [
    { name: 'branchId', in: 'query', description: 'Optional branch UUID. Global users can select a branch.', schema: uuid },
    { name: 'startDate', in: 'query', description: 'Optional inclusive start date (YYYY-MM-DD).', schema: date },
    { name: 'endDate', in: 'query', description: 'Optional inclusive end date (YYYY-MM-DD).', schema: date },
    { name: 'limit', in: 'query', description: 'Maximum records returned; defaults to 5000 and supports up to 10000.', schema: { type: 'integer', minimum: 1, maximum: 10000, default: 5000 } },
  ],
=======
  'get /organization/work-sites': [{ name: 'branchId', in: 'query', schema: uuid }],
  ...Object.fromEntries(['post /organization/work-sites', 'patch /organization/work-sites/{id}', 'put /organization/work-sites/{id}/default', 'delete /organization/work-sites/{id}'].map((key) => [key, [{ name: 'Idempotency-Key', in: 'header', required: true, schema: uuid }]])),
  'put /organization/unity-apps/{appId}/access': [{ name: 'Idempotency-Key', in: 'header', required: true, schema: uuid }],
  'delete /organization/unity-apps/{appId}/access/{accessId}': [{ name: 'Idempotency-Key', in: 'header', required: true, schema: uuid }],
  'get /tasks': [{ name: 'branchId', in: 'query', description: 'Optional branch filter; ownership and task visibility permissions still apply.', schema: uuid }],
>>>>>>> c1e7d4fb (fix code)
  'get /attendance/time-log': [
    { name: 'employeeId', in: 'query', required: true, schema: string },
    { name: 'date', in: 'query', required: true, schema: date },
  ],
  'get /leaves': [
    { name: 'branchId', in: 'query', schema: uuid },
    { name: 'employeeId', in: 'query', description: 'Employee UUID or employee_code', schema: string },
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

export function addMissingOperations(existing: Record<string, unknown>) {
  const paths: Record<string, Record<string, unknown>> = { ...existing } as Record<string, Record<string, unknown>>;
  for (const route of routes) {
    const current = paths[route.path] || {};
    if (current[route.method]) continue;
    const parameters: Array<Record<string, unknown>> = [...route.path.matchAll(/\{([^}]+)\}/g)].map((match) => ({
      name: match[1], in: 'path', required: true, schema: { type: 'string' },
    }));
    const key = `${route.method} ${route.path}`;
    parameters.push(...(queryParameters[key] || []));
    const schema = requestSchemas[key];
    paths[route.path] = {
      ...current,
      [route.method]: {
        tags: [route.tag], summary: route.summary,
        ...(route.public ? {} : { security: [{ bearerAuth: [] }] }),
        ...(parameters.length ? { parameters } : {}),
        ...(route.body ? { requestBody: { required: Boolean(schema && Array.isArray((schema as { required?: unknown }).required) && (schema as { required: unknown[] }).required.length), ...(schema ? {} : { description: 'See the route implementation for supported fields; this schema is not yet specified.' }), content: { 'application/json': { schema: schema || { type: 'object', additionalProperties: true } } } } } : {}),
        responses: { '200': { description: 'Request processed; response shape depends on the operation' }, ...(route.public ? {} : { '401': { description: 'Authentication required' } }) },
      },
    };
  }
  return paths;
}

export function addOperationDescriptions(documentedPaths: Record<string, unknown>) {
  const paths = { ...documentedPaths } as Record<string, Record<string, any>>;
  for (const path of Object.values(paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const operation = path[method];
      if (!operation || operation.description) continue;
      const summary = operation.summary || 'Process this request';
      const auth = operation.security?.length
        ? 'Authentication: send a Bearer access token.'
        : 'Authentication: this endpoint is public.';
      const body = operation.requestBody
        ? 'Request body: send JSON that matches the schema below.'
        : 'Request body: none.';
      operation.description = `${summary}. ${auth} ${body}`;
    }
  }
  return paths;
}

// Package 3 configuration routes. Keep this addition separate from terminal docs.
routes.push(
  { method: 'post', path: '/organization/branches', tag: 'Organization', summary: 'Create a branch (company-wide branches access)', body: true },
  { method: 'patch', path: '/organization/branches/{id}', tag: 'Organization', summary: 'Update branch/profile atomically (company-wide branches access)', body: true },
  { method: 'delete', path: '/organization/branches/{id}', tag: 'Organization', summary: 'Soft-delete a branch (company-wide branches access)' },
  { method: 'get', path: '/organization/branches/{id}/schedule', tag: 'Organization', summary: 'Read a schedule within branch scope' },
  { method: 'put', path: '/organization/branches/{id}/schedule', tag: 'Organization', summary: 'Atomically update branch and live-site schedules (company-wide branches access)', body: true },
  { method: 'get', path: '/organization/job-statuses', tag: 'Organization', summary: 'List shared and own-branch job statuses' },
  { method: 'post', path: '/organization/job-statuses', tag: 'Organization', summary: 'Create a job status (company-wide branches access)', body: true },
  { method: 'patch', path: '/organization/job-statuses/{id}', tag: 'Organization', summary: 'Update a job status (company-wide branches access)', body: true },
  { method: 'delete', path: '/organization/job-statuses/{id}', tag: 'Organization', summary: 'Soft-delete a job status (company-wide branches access)' },
);
const organizationTime = { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?$', nullable: true };
const organizationScheduleFields = {
  ...Object.fromEntries(['work_start_time', 'work_end_time', 'break_start_time', 'break_end_time', 'morning_check_in_start', 'morning_check_in_end', 'morning_check_out_start', 'morning_check_out_end', 'afternoon_check_in_start', 'afternoon_check_in_end', 'afternoon_check_out_start', 'afternoon_check_out_end'].map((key) => [key, organizationTime])),
  late_grace_minutes: { type: 'integer', minimum: 0, maximum: 1440 }, early_leave_grace_minutes: { type: 'integer', minimum: 0, maximum: 1440 },
  is_four_punch_enabled: { type: 'boolean' },
};
const organizationBranchFields = {
  ...organizationScheduleFields, name: { type: 'string', minLength: 1, maxLength: 200 }, location: { type: 'string', maxLength: 2000 },
  ...Object.fromEntries(['manager_name', 'company_name', 'registration_no', 'vat_no', 'industry', 'physical_address', 'physical_city', 'physical_province', 'physical_postal_code', 'physical_country', 'mailing_address', 'mailing_city', 'mailing_province', 'mailing_postal_code', 'mailing_country', 'phone_number', 'legal_tax_number', 'legal_name', 'legal_business_activity', 'legal_address', 'legal_phone_number'].map((key) => [key, { type: 'string', nullable: true }])),
  email: { type: 'string', format: 'email', nullable: true }, legal_email: { type: 'string', format: 'email', nullable: true },
  website: { type: 'string', format: 'uri', nullable: true }, logo_url: { type: 'string', nullable: true, description: 'HTTP(S) URL or base64 PNG/JPEG/WebP image' },
  currency: { type: 'string', pattern: '^[A-Z]{3}$' }, rounding_digit: { type: 'integer', minimum: 0, maximum: 6 }, is_biometrics_enabled: { type: 'boolean' },
  status: { type: 'string', enum: ['active', 'inactive'] }, latitude: { type: 'number', minimum: -90, maximum: 90, nullable: true }, longitude: { type: 'number', minimum: -180, maximum: 180, nullable: true }, geofence_radius_m: { type: 'integer', minimum: 1, maximum: 100000 },
};
const organizationBody = (fields: Record<string, unknown>, required: string[] = []) => ({ ...objectBody(fields, required), additionalProperties: false });
requestSchemas['post /organization/branches'] = organizationBody(organizationBranchFields, ['name', 'location']);
requestSchemas['patch /organization/branches/{id}'] = { ...organizationBody(organizationBranchFields), minProperties: 1 };
requestSchemas['put /organization/branches/{id}/schedule'] = { ...organizationBody({ ...organizationScheduleFields, auto_checkout_time: { ...organizationTime, nullable: false }, is_auto_checkout_enabled: { type: 'boolean' } }), minProperties: 1 };
const organizationJobFields = {
  name: { type: 'string', minLength: 1, maxLength: 200 }, description: { type: 'string', maxLength: 2000, nullable: true },
  code: { type: 'string', minLength: 1, maxLength: 100 }, color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
  status: { type: 'string', enum: ['active', 'disabled'] }, sort_order: { type: 'integer', minimum: 0, maximum: 100000 },
};
requestSchemas['post /organization/job-statuses'] = organizationBody(organizationJobFields, ['name', 'code', 'color', 'status', 'sort_order']);
requestSchemas['patch /organization/job-statuses/{id}'] = { ...organizationBody(organizationJobFields), minProperties: 1 };
for (const route of routes.filter((route) => route.path.startsWith('/organization/') && ['post /organization/branches', 'patch /organization/branches/{id}', 'delete /organization/branches/{id}', 'put /organization/branches/{id}/schedule', 'post /organization/job-statuses', 'patch /organization/job-statuses/{id}', 'delete /organization/job-statuses/{id}'].includes(`${route.method} ${route.path}`))) {
  queryParameters[`${route.method} ${route.path}`] = [{ name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', format: 'uuid' } }];
}
