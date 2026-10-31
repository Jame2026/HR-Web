import { addMissingOperations, addOperationDescriptions } from './openapi-routes.js';

const baseOpenApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'HR System API',
    version: '1.0.0',
    description: 'Express API for the HR system. Protected endpoints use a Bearer access token.',
  },
  servers: [{ url: '/api/v1', description: 'Current API' }],
  tags: [
    { name: 'Health', description: 'Service health probes' },
    { name: 'Authentication', description: 'Login and session management' },
    { name: 'Employees', description: 'Employee data' },
    { name: 'Leave', description: 'Leave requests and staged decisions' },
    { name: 'Attendance', description: 'Attendance and time logs' },
    { name: 'Time & Attendance — Shifts', description: 'Create schedules, assign employees, and manage weekly shifts from the Time & Attendance area.' },
    { name: 'Dashboard', description: 'Dashboard data' },
    { name: 'Settings', description: 'System settings' },
    { name: 'Public', description: 'Public endpoints' },
    { name: 'Biometric devices', description: 'Hardware device protocol' },
    { name: 'Terminal administration', description: 'Authenticated terminal, clock-location, biometric command, and device identity management' },
    { name: 'Holidays', description: 'Holiday calendar and types' },
    { name: 'Reference', description: 'Reference and schedule data' },
    { name: 'Notifications', description: 'Server-side notifications' },
    { name: 'Storage', description: 'S3-compatible object storage' },
    { name: 'Missions', description: 'Mission records � official trips, training, surveys and other off-site assignments' },
    { name: 'Working Outside', description: 'Employee outside-work sessions with GPS check-in and check-out' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      ApiSuccess: { type: 'object', properties: { success: { type: 'boolean', example: true }, data: {} } },
      ApiError: { type: 'object', properties: { success: { type: 'boolean', example: false }, message: { type: 'string' }, requestId: { type: 'string' } } },
      Holiday: {
        type: 'object', required: ['date', 'name', 'year', 'is_paid'],
        properties: {
          id: { type: 'string', format: 'uuid' }, date: { type: 'string', format: 'date' },
          name: { type: 'string' }, local_name: { type: 'string', nullable: true },
          year: { type: 'integer', minimum: 2000, maximum: 2100 }, is_paid: { type: 'boolean' },
          branch_id: { type: 'string', format: 'uuid', nullable: true },
        },
      },
      HolidayType: {
        type: 'object', required: ['code', 'name'],
        properties: { id: { type: 'string', format: 'uuid' }, code: { type: 'string' }, name: { type: 'string' }, remark: { type: 'string', nullable: true } },
      },
    },
  },
  paths: {
    '/health': { get: { tags: ['Health'], summary: 'Health check', responses: { '200': { description: 'Service is running' } } } },
    '/health/ready': { get: { tags: ['Health'], summary: 'Readiness check', responses: { '200': { description: 'Database is ready' }, '503': { description: 'Dependency is unavailable' } } } },
    '/auth/login': { post: { tags: ['Authentication'], summary: 'Sign in', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 6, format: 'password' } } } } } }, responses: { '200': { description: 'Signed in' }, '401': { description: 'Invalid credentials' } } } },
    '/auth/refresh': { post: { tags: ['Authentication'], summary: 'Refresh a session', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } } } } }, responses: { '200': { description: 'Session refreshed' }, '401': { description: 'Invalid refresh token' } } } },
    '/employees': { get: { tags: ['Employees'], security: [{ bearerAuth: [] }], summary: 'List employees', responses: { '200': { description: 'Employees returned' }, '401': { description: 'Authentication required' } } } },
    '/employees/me': { get: { tags: ['Employees'], security: [{ bearerAuth: [] }], summary: 'Get the signed-in employee', responses: { '200': { description: 'Employee returned' }, '401': { description: 'Authentication required' } } } },
    '/leaves/{id}/decision-state': {
      get: {
        tags: ['Leave'], security: [{ bearerAuth: [] }], summary: 'Get the current approval stage for an authorized user',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Request status and stage evaluation returned' }, '401': { description: 'Authentication required' }, '403': { description: 'Request is outside the user’s access scope' }, '404': { description: 'Leave request not found' }, '409': { description: 'Approval configuration is incomplete or ambiguous' } },
      },
    },
    '/leaves/{id}/decision': {
      post: {
        tags: ['Leave'], security: [{ bearerAuth: [] }], summary: 'Approve, endorse, or reject the current stage',
        description: 'The server selects the policy and determines whether approval is an endorsement or final approval. Repeat an identical request with the same idempotency key to safely retry.',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: false, required: ['action', 'stepId'], properties: { action: { type: 'string', enum: ['approve', 'reject'] }, stepId: { type: 'string', minLength: 1, maxLength: 256 }, note: { type: 'string', maxLength: 2000 } } } } } },
        responses: { '200': { description: 'Decision recorded or replayed' }, '400': { description: 'Invalid request or idempotency key' }, '401': { description: 'Authentication required' }, '403': { description: 'User cannot act on this stage' }, '404': { description: 'Leave request not found' }, '409': { description: 'Policy, request status, or idempotency conflict' } },
      },
    },
    '/holidays': { get: { tags: ['Holidays'], security: [{ bearerAuth: [] }], summary: 'List holidays', parameters: [{ name: 'year', in: 'query', schema: { type: 'integer' } }], responses: { '200': { description: 'Holidays returned' } } }, post: { tags: ['Holidays'], security: [{ bearerAuth: [] }], summary: 'Create a holiday', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Holiday' } } } }, responses: { '201': { description: 'Holiday created' } } } },
    '/holidays/types': { get: { tags: ['Holidays'], security: [{ bearerAuth: [] }], summary: 'List holiday types', responses: { '200': { description: 'Holiday types returned' } } }, post: { tags: ['Holidays'], security: [{ bearerAuth: [] }], summary: 'Create a holiday type', responses: { '201': { description: 'Holiday type created' } } } },
    '/reference/work-schedule-settings': { get: { tags: ['Reference'], security: [{ bearerAuth: [] }], summary: 'Get work schedule settings', responses: { '200': { description: 'Schedule settings returned' } } } },
    '/notifications/telegram/enabled': { get: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'Check Telegram notifications', responses: { '200': { description: 'Notification setting returned' } } } },
    '/notifications/telegram/send': { post: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'Send a Telegram notification', responses: { '200': { description: 'Notification sent' } } } },
    '/notifications': { get: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'List visible notifications', parameters: [{ name: 'unread', in: 'query', schema: { type: 'boolean' } }, { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 100 } }], responses: { '200': { description: 'Notifications returned' } } } },
    '/notifications/{id}/read': { patch: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'Mark a notification as read', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'Notification updated' }, '403': { description: 'Notification is not visible to the user' } } } },
    '/storage/upload-url': { post: { tags: ['Storage'], security: [{ bearerAuth: [] }], summary: 'Create a presigned upload URL', description: 'The subsequent PUT must include If-None-Match: * and the intended Content-Type. Existing keys cannot be overwritten.', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key'], properties: { key: { type: 'string' }, contentType: { type: 'string' } } } } } }, responses: { '200': { description: 'Presigned upload URL returned' }, '401': { description: 'Authentication required' }, '501': { description: 'Object storage is not configured' } } } },
    '/storage/download-url': { post: { tags: ['Storage'], security: [{ bearerAuth: [] }], summary: 'Create a presigned download URL', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key'], properties: { key: { type: 'string' } } } } } }, responses: { '200': { description: 'Presigned download URL returned' }, '401': { description: 'Authentication required' }, '501': { description: 'Object storage is not configured' } } } },
    '/storage/delete': { post: { tags: ['Storage'], security: [{ bearerAuth: [] }], summary: 'Delete an object by key', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key'], properties: { key: { type: 'string' } } } } } }, responses: { '200': { description: 'Object deleted' }, '401': { description: 'Authentication required' }, '501': { description: 'Object storage is not configured' } } } },
  },
} as const;

export const openApiDocument = {
  ...baseOpenApiDocument,
  paths: addOperationDescriptions(addMissingOperations(baseOpenApiDocument.paths)),
};
