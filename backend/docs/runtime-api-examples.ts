// Examples contain synthetic data. IDs, tokens, codes, and credentials must be
// replaced with values from the running test environment.
type Example = { summary: string; value: Record<string, unknown> };
type Examples = Record<string, Example>;
const example = (summary: string, value: Record<string, unknown>): Example => ({ summary, value });
const id = '11111111-1111-4111-8111-111111111111';
const password = 'ExamplePassword123!';

export const runtimeRequestExamples: Record<string, Examples> = {
  'post /auth/login': {
    email: example('Sign in with a test email', { email: 'tester@example.com', password }),
    phone: example('Sign in with a test phone number', { email: '+85512345678', password }),
  },
  'post /auth/refresh': { refresh: example('Use the refreshToken returned by login', { refreshToken: 'REPLACE_WITH_REFRESH_TOKEN' }) },
  'post /auth/logout': { logout: example('Revoke the supplied refresh token', { refreshToken: 'REPLACE_WITH_REFRESH_TOKEN' }) },
  'post /auth/forgot-password': { request: example('Request instructions for a test account', { email: 'tester@example.com' }) },
  'post /auth/reset-password': { reset: example('Use a fresh password reset token', { token: 'REPLACE_WITH_RESET_TOKEN', newPassword: password }) },
  'post /auth/password-reset/request': { request: example('Request administrator approval; leave honeypot fields empty', { identifier: 'tester@example.com', companyHp: '', honeypot: '', website: '' }) },
  'post /auth/otp/send': { email: example('Send an OTP to a configured test account', { identifier: 'tester@example.com' }) },
  'post /auth/otp/verify': { verify: example('Replace the sample OTP with the delivered code', { identifier: 'tester@example.com', otp: '123456' }) },
  'put /auth/me': { profile: example('Update the signed-in account metadata', { metadata: { display_name: 'API Tester' } }) },
  // safe-anything:ignore — synthetic placeholder for API documentation, not a real credential.
  'post /auth/change-password': { change: example('Use the test account current password', { currentPassword: 'REPLACE_WITH_CURRENT_PASSWORD', newPassword: password }) },
  // safe-anything:ignore — synthetic placeholder for API documentation, not a real credential.
  'post /auth/update-password': { update: example('Use the test account current password', { currentPassword: 'REPLACE_WITH_CURRENT_PASSWORD', newPassword: password }) },
  'post /auth/webauthn/register': {
    options: example('Generate a registration challenge', { step: 'options', rpID: 'localhost', origin: 'http://localhost:3002', deviceLabel: 'Test passkey' }),
  },
  'post /auth/webauthn/authenticate': {
    options: example('Generate an authentication challenge for an existing passkey', { step: 'options', rpID: 'localhost', origin: 'http://localhost:3002' }),
  },
  'post /auth/admin/invite': { invite: example('Invite a test account (requires administrator access)', { email: 'invitee@example.com', displayName: 'Test Invitee', redirectTo: 'http://localhost:3002' }) },
  'post /auth/admin/phone-user': { create: example('Create a phone account without sending an invitation', { phone: '+85512345678', password, displayName: 'Phone Tester', sendInvite: false }) },
  'post /auth/admin/roles': {
    listDeleted: example('List deleted accounts', { action: 'list_deleted_users' }),
    update: example('Replace assignmentId and roleId with IDs from the admin list APIs', { action: 'update_role', assignmentId: '1', roleId: '2' }),
    remove: example('Soft-delete an assignment', { action: 'delete_assignment', assignmentId: '1' }),
    restore: example('Restore an assignment', { action: 'restore_assignment', assignmentId: '1' }),
    deleteForever: example('Permanently delete a disposable test account', { action: 'delete_user_forever', assignmentId: '1' }),
  },
  'post /auth/admin/password-reset-requests': {
    approve: example('Approve an existing pending request', { requestId: id, action: 'approve', note: 'Approved for API testing', redirectTo: 'http://localhost:3002' }),
    reject: example('Reject an existing pending request', { requestId: id, action: 'reject', note: 'Rejected for API testing' }),
  },
  'post /auth/admin/app-roles': { create: example('Create a test role', { name: 'API Test Role', description: 'Disposable test role', is_admin: false, allowed_modules: ['employees'] }) },
  'put /auth/admin/app-roles/{id}': { update: example('Update a test role', { description: 'Updated in Swagger', allowed_modules: ['employees'] }) },
  'post /storage/upload-url': { upload: example('Create a URL for a new test object', { key: 'documents/api-tests/swagger-test.txt', contentType: 'text/plain' }) },
  'post /storage/download-url': { download: example('Sign an existing test object', { key: 'documents/api-tests/swagger-test.txt' }) },
  'post /storage/delete': { remove: example('Delete the disposable test object', { key: 'documents/api-tests/swagger-test.txt' }) },
  'post /notifications/telegram/send': { send: example('Send to the configured test destination', { message: 'Swagger API test notification' }) },
  'post /notifications/telegram/webhook': { ignoredUpdate: example('Verify the webhook secret without sending a Telegram reply', { update_id: 100001 }) },
};

export const runtimeReadOperations = [
  'get /auth/me', 'get /auth/password-reset/status/{requestId}',
  'get /auth/reset-password/preview/{token}', 'get /auth/admin/users',
  'get /auth/admin/my-role', 'get /auth/admin/app-roles',
  'get /auth/admin/assignments', 'get /auth/admin/password-reset-requests',
  'delete /auth/admin/app-roles/{id}', 'delete /auth/admin/password-reset-requests/{id}',
  'get /notifications/telegram/enabled',
];

const publicOperations = new Set([
  'post /auth/login', 'post /auth/refresh', 'post /auth/logout',
  'post /auth/forgot-password', 'post /auth/reset-password',
  'post /auth/password-reset/request', 'get /auth/password-reset/status/{requestId}',
  'get /auth/reset-password/preview/{token}', 'post /auth/otp/send',
  'post /auth/otp/verify', 'post /notifications/telegram/webhook',
]);

export const runtimeApiTestCollection = {
  baseUrl: 'http://localhost:4000/api/v1',
  instructions: 'Replace synthetic IDs, passwords, tokens and OTPs with test-environment values. Send requests individually. WebAuthn verification requires a real browser credential response.',
  requests: [...Object.keys(runtimeRequestExamples), ...runtimeReadOperations].flatMap((key) => {
    const [method, path] = key.split(' ');
    const examples = runtimeRequestExamples[key] || { noBody: { summary: 'No JSON request body', value: undefined } };
    return Object.entries(examples).map(([name, item]) => ({
      name: `${key} (${name})`, description: item.summary, method: method.toUpperCase(), path,
      headers: {
        ...(item.value ? { 'Content-Type': 'application/json' } : {}),
        ...(!publicOperations.has(key) ? { Authorization: 'Bearer REPLACE_WITH_ACCESS_TOKEN' } : {}),
        ...(path.endsWith('/webhook') ? { 'X-Telegram-Bot-Api-Secret-Token': 'REPLACE_WITH_TELEGRAM_WEBHOOK_SECRET' } : {}),
      },
      ...(item.value ? { body: item.value } : {}),
    }));
  }),
};

type Operation = {
  description?: string; security?: unknown[]; parameters?: Array<Record<string, unknown>>;
  requestBody?: { content: Record<string, { schema?: unknown; examples?: Examples }> };
  responses?: Record<string, unknown>;
};

/** Enrich existing operations only: documentation must never advertise an absent API. */
export function addRuntimeApiExamples(paths: Record<string, Record<string, unknown>>) {
  // Registered by routes/system/telegram.routes.ts, but absent from the legacy
  // OpenAPI route inventory. Telegram uses a shared-secret header, not a JWT.
  paths['/notifications/telegram/webhook'] = {
    ...paths['/notifications/telegram/webhook'],
    post: {
      tags: ['Notifications'], summary: 'Receive a Telegram bot update', security: [],
      description: 'Requires TELEGRAM_WEBHOOK_SECRET on the server. The ignored-update example validates the secret without delivering a message.',
      parameters: [{ name: 'X-Telegram-Bot-Api-Secret-Token', in: 'header', required: true, schema: { type: 'string' }, example: 'REPLACE_WITH_TELEGRAM_WEBHOOK_SECRET' }],
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { update_id: { type: 'integer' }, message: { type: 'object', additionalProperties: true } }, additionalProperties: true } } } },
      responses: {
        '200': { description: 'Update processed or ignored', content: { 'application/json': { example: { ok: true } } } },
        '401': { description: 'Invalid webhook secret' },
        '503': { description: 'Webhook secret is not configured' },
      },
    },
  };
  for (const key of [...Object.keys(runtimeRequestExamples), ...runtimeReadOperations]) {
    const [method, path] = key.split(' ');
    const operation = paths[path]?.[method] as Operation | undefined;
    if (!operation) throw new Error(`Missing runtime API documentation: ${key}`);
    const media = operation.requestBody?.content['application/json'];
    if (runtimeRequestExamples[key]) {
      if (!media) throw new Error(`Missing JSON request schema: ${key}`);
      media.examples = runtimeRequestExamples[key];
    }
    operation.description = [operation.description,
      publicOperations.has(key) ? 'No Bearer token is required.' : 'Use Authorize with the accessToken from POST /auth/login. Account administration also requires appropriate permissions.',
      'Examples use synthetic test data; replace IDs, credentials, OTPs and tokens with values from your environment.',
      path.includes('/webauthn/') ? 'Run step=options first. For step=verify, send response from a real browser WebAuthn ceremony using that challenge; a static JSON credential cannot pass verification.' : '',
    ].filter(Boolean).join('\n\n');
    operation.security = publicOperations.has(key) ? [] : [{ bearerAuth: [] }];
    operation.parameters = operation.parameters?.map((parameter) => ({
      ...parameter,
      ...(parameter.in === 'path' ? { example: parameter.name === 'token' ? 'REPLACE_WITH_RESET_TOKEN' : parameter.name === 'requestId' ? id : 'REPLACE_WITH_RECORD_ID' } : {}),
    }));
  }
  const successExamples: Record<string, unknown> = {
    'post /auth/login': { accessToken: 'EXAMPLE_ACCESS_TOKEN', refreshToken: 'EXAMPLE_REFRESH_TOKEN', expiresAt: 1794000000, telegramOtpEnabled: false, user: { id, email: 'tester@example.com', role: 'STAFF' }, employee: null },
    'post /auth/refresh': { accessToken: 'EXAMPLE_ACCESS_TOKEN', refreshToken: 'EXAMPLE_REFRESH_TOKEN', expiresAt: 1794000000, sessionId: id },
    'post /auth/logout': { success: true },
    'get /auth/reset-password/preview/{token}': { valid: true, email: 'tester@example.com' },
    'get /auth/password-reset/status/{requestId}': { status: 'pending', resetLink: null, actedAt: null },
    'post /storage/upload-url': { uploadUrl: 'https://storage.example.com/documents/api-tests/swagger-test.txt?EXAMPLE_SIGNATURE', publicUrl: 'https://storage.example.com/documents/api-tests/swagger-test.txt', key: 'documents/api-tests/swagger-test.txt' },
    'post /storage/download-url': { downloadUrl: 'https://storage.example.com/documents/api-tests/swagger-test.txt?EXAMPLE_SIGNATURE', key: 'documents/api-tests/swagger-test.txt' },
    'post /storage/delete': { success: true },
    'get /notifications/telegram/enabled': { enabled: true },
    'post /notifications/telegram/send': { sent: true },
  };
  for (const [key, data] of Object.entries(successExamples)) {
    const [method, path] = key.split(' ');
    const operation = paths[path][method] as Operation;
    operation.responses = {
      ...operation.responses,
      '200': { ...(operation.responses?.['200'] as object), content: { 'application/json': { schema: { type: 'object', required: ['success', 'message', 'data'], properties: { success: { type: 'boolean' }, message: { type: 'string' }, data: { type: 'object', additionalProperties: true } } }, example: { success: true, message: 'Success', data } } } },
    };
  }
  return paths;
}
