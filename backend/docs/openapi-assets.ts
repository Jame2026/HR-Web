import { updateAssetRecordSchema, deleteAssetRecordSchema } from '../modules/it-management/assets/controllers/it-asset-record.controller.js';
import { z } from 'zod';
import type { Route } from './openapi-route-types.js';
import { itAssetSchema, assetImportSchema, createAssetTransferSchema, patchAssetTransferSchema } from '../modules/it-management/validators/it-asset.validator.js';
import { batchAssignmentSchema, batchReturnSchema, assignmentByTagsSchema, returnAssignmentSchema } from '../modules/it-management/validators/asset-assignment.validator.js';
import { assetRequestInputSchema, assetRequestDecisionSchema } from '../modules/it-management/assets/controllers/it-asset-requests.controller.js';
import { assetApprovalSettingsWriteSchema } from '../modules/it-management/assets/controllers/it-asset-approval-settings.controller.js';
import { assetMovementPlanSchema } from '../modules/it-management/assets/controllers/it-asset-movement.controller.js';
import { assetStatusInput, assetStatusUpdateInput } from '../modules/it-management/assets/controllers/it-asset-statuses.controller.js';
import { assetTaggingWriteSchema } from '../modules/it-management/assets/controllers/it-asset-tagging.controller.js';
import { assetCategoriesWriteSchema } from '../modules/it-management/assets/controllers/it-asset-categories.controller.js';
import { assetConditionsWriteSchema } from '../modules/it-management/assets/controllers/it-asset-conditions.controller.js';
import { assetCategoryTypesWriteSchema } from '../modules/it-management/assets/controllers/it-asset-category-types.controller.js';
import { assetOptionsWriteSchemas } from '../modules/it-management/assets/controllers/it-asset-purposes.controller.js';

const tag = 'IT assets';
const common = 'Bearer authentication is required. Module, business-unit and organization access are enforced by the server.';
const route = (method: Route['method'], path: string, summary: string, description?: string): Route => ({
  method, path: path.startsWith('/it/') ? path : `/it/assets${path}`, tag, summary,
  description: `${description || summary}. ${common}`,
  ...(['post', 'put', 'patch'].includes(method) || method === 'delete' && (path.includes('/it/assets/assignments/') || path.includes('/movement-plan')) ? { body: true } : {}),
});
export const assetRoutes: Route[] = [
  route('get', '/catalog', 'List branch-scoped assets for employee assignment'),
  route('get', '/employees/{id}', 'List assets for an authorized employee'),
  route('post', '', 'Register asset inventory', 'Creates one record per unit. Serial-tracked assets must be registered individually; category rules control serial, tag and warranty requirements'),
  route('patch', '/{id}', 'Update an asset', 'Updates details or unassigned lifecycle status; use assignment and return endpoints for handovers'),
  route('delete', '/{id}', 'Move an unassigned asset to the recycle bin'),
  route('get', '/{id}', 'Get an authorized asset with assignment details'),
  route('get', '/it/assets/assignments', 'List authorized assignment cycles', 'Management scope returns assignment resources with resolved assignment and return records. scope=mine returns the authenticated employee asset view; status defaults to assigned for that scope'),
  route('get', '/it/assets/assignments/{id}', 'Get one assignment cycle', 'Use the assignment table ID, not the audit event ID'),
  route('post', '/it/assets/assignments', 'Assign assets to one employee', 'Accepts either assignments or asset_tags. Saves the entire batch atomically. Dates use YYYY-MM-DD; to_date must be null when to_date_never is true'),
  route('patch', '/it/assets/assignments/{id}', 'Correct an assignment or return', 'Use the assignment cycle ID and part=assignment or return (default assignment). Requires the current expected_revision audit token. Only supplied fields change; assign_note and return_note appear as Assign Condition and Return Condition'),
  route('delete', '/it/assets/assignments/{id}', 'Delete a handover record from display', 'Select part=assignment or return (default assignment). Requires expected_revision. Preserves audit evidence; an active assignment must be returned first. force is an optional guarded deletion mode'),
  route('post', '/it/assets/assignments/{id}/return', 'Return one assignment cycle', 'Uses the assignment cycle ID and rejects a closed or stale handover'),
  route('post', '/it/assets/returns', 'Return assets from one employee', 'Saves all returns atomically. expected_assignment_id identifies the current cycle; null is allowed only for legacy custody without an open assignment'),
  route('post', '/import', 'Import inventory assets atomically'),
  route('post', '/it/assets/transfers', 'Transfer an asset to a BU or site', 'Writes source/destination snapshots and an effective date. Stored inventory location changes immediately; the employee asset view projects the old location until the effective date. Does not schedule a background transfer'),
  route('patch', '/it/assets/transfers/{id}', 'Correct a transfer record', 'Requires expected_revision; changing the destination updates inventory immediately. Date, remark and attachment corrections preserve the transfer identity'),
  route('delete', '/it/assets/transfers/{id}', 'Delete a transfer record from display', 'Appends audit deletion; this does not undo the stored inventory location'),
  route('put', '/{id}/movement-plan', 'Plan the next asset recipient', 'Records a planned handover without changing custody. expected_revision is null when there is no active plan'),
  route('delete', '/{id}/movement-plan', 'Cancel the next recipient plan'),
  route('get', '/requests/options', 'Get categories and approval context for a BU', 'global_approvals.purchase and global_approvals.repair are true when an Approval Flow assignment matches the requester and BU; such requests use that flow instead of the BU and Finance approvers'),
  route('get', '/requests', 'List authorized purchase or repair requests', 'Also includes requests where the user is a reviewer, CC or requester in their Approval Flow. Requests on an Approval Flow have status pending_approval and an approval_instance_id while under review; transitions and actions show what the caller can do at the current step, and can_view_approval tells whether GET /approval-flows/reviews/{id} is available'),
  route('post', '/requests', 'Submit a purchase or repair request', 'Purchase requires category_id, asset_name and specifications. Repair requires one existing asset and quantity 1; inventory details are loaded by the server. Allow Request must be enabled. When an Approval Flow assignment matches the requester and BU, the request starts in pending_approval on that flow and its first reviewers are notified; otherwise it uses the BU and Finance approval settings. Submission alone does not change inventory'),
  route('post', '/requests/{id}/decisions', 'Act on a purchase or repair request', 'Actions: approve, reject, cancel, mark_purchased, receive, start_repair, complete_repair. Allowed actions depend on permissions, current stage and approval mode. Start Repair requires an unassigned asset; Complete Repair requires actual_cost and condition. Receive requires exactly the approved quantity of inventory entries. Costs may not exceed the approved budget. expected_revision prevents stale decisions. For a request in pending_approval on an Approval Flow, approve and reject are recorded on that flow for the current step; the request becomes approved after the last approval step or rejected on any rejection'),
  route('get', '/approval-settings', 'Get BU and Finance approval settings'),
  route('put', '/approval-settings', 'Save BU and Finance approvers', 'Administrators only. Approvers must be independent active accounts; AND requires BU then Finance, OR allows either approver to approve'),
  route('get', '/statuses', 'List asset status definitions'),
  route('post', '/statuses', 'Create an asset status definition'),
  route('put', '/statuses/{id}', 'Update an asset status with its version'),
  route('delete', '/statuses/{id}', 'Delete an unused custom asset status', 'Supply version as a query parameter. System statuses cannot be deleted'),
  ...(['categories', 'conditions', 'category-types', 'purposes', 'brands', 'status-types', 'branch-models', 'tagging'] as const).flatMap(name => [
    route('get', `/${name}`, `Get asset ${name}`, name === 'tagging' || name === 'branch-models' ? 'BU-scoped settings' : 'Shared asset catalog; branchId is optional legacy context'),
    route('put', `/${name}`, `Save asset ${name}`, 'Requires the version returned by GET; use null for an unconfigured catalog. A stale version returns 409'),
  ]),
];

// Request bodies are the controllers' own validation schemas, so the docs cannot drift from the API.
const sharedOptions = assetOptionsWriteSchemas(true);
const schemas: Record<string, z.ZodType> = {
  'post /it/assets': itAssetSchema,
  'patch /it/assets/{id}': itAssetSchema.partial(),
  'post /it/assets/import': assetImportSchema,
  'post /it/assets/assignments': z.union([batchAssignmentSchema, assignmentByTagsSchema]),
  'post /it/assets/returns': batchReturnSchema,
  'post /it/assets/assignments/{id}/return': returnAssignmentSchema,
  'patch /it/assets/assignments/{id}': updateAssetRecordSchema,
  'delete /it/assets/assignments/{id}': deleteAssetRecordSchema,
  'post /it/assets/transfers': createAssetTransferSchema,
  'patch /it/assets/transfers/{id}': patchAssetTransferSchema,
  'put /it/assets/{id}/movement-plan': assetMovementPlanSchema,
  'delete /it/assets/{id}/movement-plan': assetMovementPlanSchema.pick({ expected_revision: true }),
  'post /it/assets/requests': assetRequestInputSchema,
  'post /it/assets/requests/{id}/decisions': assetRequestDecisionSchema,
  'put /it/assets/approval-settings': assetApprovalSettingsWriteSchema,
  'post /it/assets/statuses': assetStatusInput,
  'put /it/assets/statuses/{id}': assetStatusUpdateInput,
  'put /it/assets/tagging': assetTaggingWriteSchema,
  'put /it/assets/categories': assetCategoriesWriteSchema,
  'put /it/assets/conditions': assetConditionsWriteSchema,
  'put /it/assets/category-types': assetCategoryTypesWriteSchema,
  'put /it/assets/purposes': sharedOptions.purposes,
  'put /it/assets/brands': sharedOptions.brands,
  'put /it/assets/status-types': sharedOptions.statusTypes,
  'put /it/assets/branch-models': assetOptionsWriteSchemas(false).models,
};
export const assetRequestSchemas = Object.fromEntries(Object.entries(schemas).map(([key, schema]) => [key, z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input' })]));
const branchQuery = (required = false) => ({ name: 'branchId', in: 'query', required, schema: { type: 'string', format: 'uuid' } });
const partQuery = { name: 'part', in: 'query', schema: { type: 'string', enum: ['assignment', 'return'], default: 'assignment' } };
export const assetQueryParameters: Record<string, Array<Record<string, unknown>>> = {
  'get /it/assets/assignments': [branchQuery(), { name: 'scope', in: 'query', schema: { type: 'string', enum: ['management', 'mine'], default: 'management' } }, { name: 'status', in: 'query', schema: { type: 'string', enum: ['assigned', 'returned'] } }, ...['asset_id', 'employee_id'].map(name => ({ name, in: 'query', schema: { type: 'string', format: 'uuid' }, description: 'Management scope only.' }))],
  'patch /it/assets/assignments/{id}': [partQuery],
  'delete /it/assets/assignments/{id}': [partQuery],
  'get /it/assets/tagging': [branchQuery(true), { name: 'category', in: 'query', schema: { type: 'string', maxLength: 255 } }],
  'get /it/assets/branch-models': [branchQuery(true)],
  'get /it/assets/requests/options': [branchQuery(true)],
  'get /it/assets/approval-settings': [branchQuery(true)],
  'get /it/assets/requests': [branchQuery(), { name: 'scope', in: 'query', schema: { type: 'string', enum: ['management', 'approvals'] } }, { name: 'all', in: 'query', schema: { type: 'string', enum: ['true'] }, description: 'All business units; super administrators only.' }],
  'delete /it/assets/statuses/{id}': [{ name: 'version', in: 'query', required: true, schema: { type: 'integer', minimum: 1 } }],
  'get /it/assets/overview': [branchQuery(), { name: 'all', in: 'query', schema: { type: 'string', enum: ['true'] } }],
  'get /it/assets/catalog': [branchQuery()],
};
for (const name of ['categories', 'conditions', 'category-types', 'purposes', 'brands', 'status-types']) {
  assetQueryParameters[`get /it/assets/${name}`] = [branchQuery()];
}
