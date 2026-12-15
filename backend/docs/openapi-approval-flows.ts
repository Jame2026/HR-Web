import { z } from 'zod';
import type { Route } from './openapi-route-types.js';
import { assignmentSchema, flowSchema, moduleSchema } from '../modules/approval-flows/approval-policy.js';

const tag = 'Approval flows';
const superAdminOnly = 'Global Super Admins only.';
const participantsOnly = 'Signed-in users; a review is visible only to its reviewers, CC recipients and requester.';

/** Builds one documented Approval Flows route; POST and PUT routes carry a JSON body. */
const route = (method: Route['method'], path: string, summary: string, access: string, description?: string): Route => ({
  method, path: `/approval-flows${path}`, tag, summary,
  description: `${description ? `${description}. ` : ''}${access}`,
  ...(method === 'post' || method === 'put' ? { body: true } : {}),
});

export const approvalFlowRoutes: Route[] = [
  route('get', '/settings', 'Load Approval Flows settings', superAdminOnly,
    'Returns flows, assignments, roles, connected modules, module choices and reviewer employee names'),
  route('post', '/modules', 'Connect an approval module', superAdminOnly),
  route('post', '/modules/bulk', 'Connect several approval modules at once', superAdminOnly),
  route('put', '/modules/{code}', 'Rename an approval module', superAdminOnly, 'Only the display name changes; the module code is fixed'),
  route('delete', '/modules/{code}', 'Remove an approval module', superAdminOnly, 'Assignments for the module are deactivated'),
  route('get', '/employees', 'Search employees for a Specific Employee reviewer', superAdminOnly),
  route('post', '/flows', 'Create an approval flow', superAdminOnly,
    'Steps use AND (every reviewer group approves), OR (one approves) or CC (notified). At least one step must be AND or OR'),
  route('put', '/flows/{id}', 'Update an approval flow', superAdminOnly, 'Running approvals keep the flow they started with'),
  route('put', '/flows/{id}/steps', 'Save the steps of an approval flow', superAdminOnly,
    'expectedSteps must equal the steps last loaded; a different value means someone else changed the flow (409)'),
  route('delete', '/flows/{id}', 'Delete an approval flow', superAdminOnly, 'Refused (409) when the flow is assigned or has approval history; deactivate it instead'),
  route('post', '/assignments', 'Assign a flow to a module', superAdminOnly,
    'Order 1 is checked first. Within the matching scope, the flow whose steps match the employee AND/OR approval condition is preferred. Only Time Request, Asset Purchase and Asset Repair accept new active assignments'),
  route('post', '/assignments/bulk', 'Assign the same flow to several modules', superAdminOnly),
  route('put', '/assignments/{id}', 'Update, activate or deactivate an assignment', superAdminOnly),
  route('delete', '/assignments/{id}', 'Delete an assignment', superAdminOnly),
  route('get', '/preview', 'Preview the flow and approvers a new request would get', 'Signed-in users.',
    'Returns null when no assignment matches the module and employee'),
  route('get', '/reviews/{id}', 'Get one approval', participantsOnly,
    'Request summary, steps with reviewers, decisions, and whether the caller can decide or cancel'),
  route('post', '/reviews/{id}/decisions', 'Approve, reject or cancel an approval', participantsOnly,
    'version must equal the approval version last loaded (409 when it changed). Only the waiting step reviewers decide; on a Time Request a CC reviewer may also decide and that decision is final. Only the requester cancels'),
];

const moduleRegistration = z.object({ code: moduleSchema, name: z.string().trim().min(1).max(120) }).strict();
const schemas: Record<string, z.ZodType> = {
  'post /approval-flows/modules': moduleRegistration,
  'post /approval-flows/modules/bulk': z.array(moduleRegistration).min(2).max(moduleSchema.options.length),
  'put /approval-flows/modules/{code}': z.object({ name: z.string().trim().min(1).max(120) }).strict(),
  'post /approval-flows/flows': flowSchema,
  'put /approval-flows/flows/{id}': flowSchema,
  'put /approval-flows/flows/{id}/steps': z.object({
    steps: flowSchema.shape.steps,
    expectedSteps: z.array(z.json()).describe('The steps as last loaded, used to detect concurrent changes'),
  }).strict(),
  'post /approval-flows/assignments': assignmentSchema,
  'post /approval-flows/assignments/bulk': z.object({
    modules: z.array(moduleSchema).min(2).max(moduleSchema.options.length),
    fields: assignmentSchema.omit({ module: true }),
  }).strict(),
  'put /approval-flows/assignments/{id}': assignmentSchema,
  'post /approval-flows/reviews/{id}/decisions': z.object({
    action: z.enum(['approve', 'reject', 'cancel']),
    remark: z.string().trim().min(1).max(2000),
    version: z.number().int().nonnegative().describe('Approval version last loaded'),
  }).strict(),
};
export const approvalFlowRequestSchemas = Object.fromEntries(
  Object.entries(schemas).map(([key, schema]) => [key, z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input' })]),
);

export const approvalFlowQueryParameters: Record<string, Array<Record<string, unknown>>> = {
  'get /approval-flows/employees': [{ name: 'search', in: 'query', schema: { type: 'string', maxLength: 120 }, description: 'Name or employee code' }],
  'get /approval-flows/preview': [
    { name: 'module', in: 'query', required: true, schema: { type: 'string', enum: moduleSchema.options } },
    { name: 'employeeId', in: 'query', required: true, schema: { type: 'string', format: 'uuid' } },
    { name: 'leaveDays', in: 'query', schema: { type: 'number', minimum: 0 }, description: 'Leave only: skips reviewers whose minimum leave days are not reached' },
  ],
};

/** Error responses shared by every Approval Flows operation. */
export const approvalFlowErrorResponses = {
  '400': { description: 'Invalid input' },
  '403': { description: 'Caller is not allowed (Super Admin only, or not a reviewer / requester of this approval)' },
  '404': { description: 'Flow, assignment, module or approval not found' },
  '409': { description: 'Changed by someone else, Order already in use, or no approver can be found; refresh before retrying' },
};
