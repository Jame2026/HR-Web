import addMissingOperations from './openapi-routes.js';
import { candidateOpenApiPaths } from './candidates.openapi.js';
import { addRuntimeApiExamples } from './runtime-api-examples.js';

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
    { name: 'Approval flows', description: 'Global approval flows: flows, assignments, modules and reviews' },
    { name: 'Dashboard', description: 'Dashboard data' },
    { name: 'Settings', description: 'System settings' },
    { name: 'Public', description: 'Public endpoints' },
    { name: 'Biometric devices', description: 'Hardware device protocol' },
    { name: 'Holidays', description: 'Holiday calendar and types' },
    { name: 'Reference', description: 'Reference and schedule data' },
    { name: 'Notifications', description: 'Server-side notifications' },
    { name: 'Meeting rooms', description: 'Branch-scoped room management and booking approvals' },
    { name: 'Storage', description: 'S3-compatible object storage' },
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
    '/system/exports/business-data': { get: {
      tags: ['Settings'], security: [{ bearerAuth: [] }], summary: 'Export all HRMS business data',
      description: 'Streams a JSON download containing all public business tables, including soft-deleted rows. Authentication sessions, tokens, one-time passwords, WebAuthn data, and rate-limit records are excluded. Secret system-setting values are redacted. Restricted to super administrators.',
      responses: {
        '200': { description: 'JSON business-data export', content: { 'application/json': { schema: { type: 'object', properties: { metadata: { type: 'object' }, data: { type: 'object' } } } } } },
        '401': { description: 'Authentication required' }, '403': { description: 'Super administrator access required' },
      },
    } },
    '/auth/login': { post: { tags: ['Authentication'], summary: 'Sign in', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', description: 'Email address or phone number' }, password: { type: 'string', minLength: 6, format: 'password' } } } } } }, responses: { '200': { description: 'Signed in' }, '401': { description: 'Invalid credentials' } } } },
    '/auth/refresh': { post: { tags: ['Authentication'], summary: 'Refresh a session', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } } } } }, responses: { '200': { description: 'Session refreshed' }, '401': { description: 'Invalid refresh token' } } } },
    '/employees': { get: { tags: ['Employees'], security: [{ bearerAuth: [] }], summary: 'List employees', responses: { '200': { description: 'Employees returned' }, '401': { description: 'Authentication required' } } } },
    '/employees/me': { get: { tags: ['Employees'], security: [{ bearerAuth: [] }], summary: 'Get the signed-in employee', responses: { '200': { description: 'Employee returned' }, '401': { description: 'Authentication required' } } } },
    '/leaves/calculate': { post: {
      tags: ['Leave'], security: [{ bearerAuth: [] }], summary: 'Calculate annual leave from scheduled working hours',
      description: 'Uses assigned shifts and the employee schedule; eight working hours deduct one day. Hourly and half leave apply to one shift date.',
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['employee_id', 'start_date', 'end_date', 'period'], properties: {
        employee_id: { type: 'string', format: 'uuid' }, start_date: { type: 'string', format: 'date' }, end_date: { type: 'string', format: 'date' }, period: { type: 'string', enum: ['daily', 'hourly', 'half'] }, start_minute: { type: 'integer', minimum: 0, maximum: 1439 }, end_minute: { type: 'integer', minimum: 0, maximum: 1439 },
      } } } } },
      responses: { '200': { description: 'Working minutes and deduction in days' }, '400': { description: 'Invalid dates, period or shift times' }, '401': { description: 'Authentication required' }, '403': { description: 'Employee is outside the caller’s scope' } },
    } },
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
    '/notifications/telegram/send': { post: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'Send a Telegram notification', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: false, required: ['message'], properties: { message: { type: 'string', minLength: 1, maxLength: 4096, example: 'Test notification' }, buttonText: { type: 'string', minLength: 1, maxLength: 80 }, buttonUrl: { type: 'string', format: 'uri', example: 'https://hrsystem.opssolution.tech/attendance' }, chat_id: { type: 'string', minLength: 1, maxLength: 64 } } } } } }, responses: { '200': { description: 'Notification sent' }, '400': { description: 'Invalid Telegram message payload' }, '401': { description: 'Authentication required' }, '403': { description: 'Chat override requires administrator access' }, '503': { description: 'Telegram notifications are disabled' }, '501': { description: 'Telegram bot or destination is not configured' }, '502': { description: 'Telegram rejected the message' } } } },
    '/notifications': { get: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'List visible notifications', parameters: [{ name: 'unread', in: 'query', schema: { type: 'boolean' } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } }, { name: 'entityId', in: 'query', description: 'Optional UUID of the related record; leave blank to list without this filter', schema: { type: 'string', format: 'uuid' } }, { name: 'since', in: 'query', description: 'Return notifications created at or after this ISO 8601 timestamp', schema: { type: 'string', format: 'date-time' } }], responses: { '200': { description: 'Notifications returned' }, '400': { description: 'Invalid notification filters' } } } },
    '/notifications/{id}/read': { post: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'Mark a notification as read', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'Notification updated' }, '403': { description: 'Notification is not visible to the user' } } } },
    '/storage/upload-url': { post: { tags: ['Storage'], security: [{ bearerAuth: [] }], summary: 'Create a presigned upload URL', description: 'The subsequent PUT must include If-None-Match: * and the intended Content-Type. Existing keys cannot be overwritten.', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key'], properties: { key: { type: 'string' }, contentType: { type: 'string' } } } } } }, responses: { '200': { description: 'Presigned upload URL returned' }, '401': { description: 'Authentication required' }, '501': { description: 'Object storage is not configured' } } } },
    '/storage/download-url': { post: { tags: ['Storage'], security: [{ bearerAuth: [] }], summary: 'Create a presigned download URL', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key'], properties: { key: { type: 'string' } } } } } }, responses: { '200': { description: 'Presigned download URL returned' }, '401': { description: 'Authentication required' }, '501': { description: 'Object storage is not configured' } } } },
    '/storage/delete': { post: { tags: ['Storage'], security: [{ bearerAuth: [] }], summary: 'Delete an object by key', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key'], properties: { key: { type: 'string' } } } } } }, responses: { '200': { description: 'Object deleted' }, '401': { description: 'Authentication required' }, '501': { description: 'Object storage is not configured' } } } },
  },
} as const;

const paths: Record<string, Record<string, unknown>> = { ...addMissingOperations(baseOpenApiDocument.paths), ...candidateOpenApiPaths };
export const openApiDocument = { ...baseOpenApiDocument, paths: addRuntimeApiExamples(paths) };
