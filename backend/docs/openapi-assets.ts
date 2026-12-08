import { z } from 'zod';
import type { Route } from './openapi-route-types.js';
import { itAssetSchema, assetImportSchema, assetChangeStatusSchema, assetTransferEditSchema, assetAttachmentsSchema } from '../modules/it-management/validators/it-asset.validator.js';
import { batchAssignmentSchema, batchReturnSchema, assignmentFields } from '../modules/it-management/validators/asset-assignment.validator.js';
import { taggingSettingsSchema } from '../modules/it-management/assets/services/asset-tagging.js';
import { AssetRequestAction } from '../modules/it-management/assets/constants/asset-request.enums.js';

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
  route('get', '/requests/options', 'Get categories and approval context for a BU'),
  route('get', '/requests', 'List authorized purchase or repair requests'),
  route('post', '/requests', 'Submit a purchase or repair request', 'Purchase requires category_id, asset_name and specifications. Repair requires one existing asset and quantity 1; inventory details are loaded by the server. Allow Request must be enabled. Submission alone does not change inventory'),
  route('post', '/requests/{id}/decisions', 'Act on a purchase or repair request', 'Actions: approve, reject, cancel, mark_purchased, receive, start_repair, complete_repair. Allowed actions depend on permissions, current stage and approval mode. Start Repair requires an unassigned asset; Complete Repair requires actual_cost and condition. Receive requires exactly the approved quantity of inventory entries. Costs may not exceed the approved budget. expected_revision prevents stale decisions'),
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

const uuid = z.uuid();
const note = z.string().trim().max(2000);
const date = z.iso.date();
const attachments = assetAttachmentsSchema;
const option = z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(255), remark: z.string().max(1000).optional(), status: z.enum(['Active', 'Inactive']) }).strict();
const catalog = (key: string, item: z.ZodType = option) => z.object({ branch_id: uuid.nullable().optional(), version: z.string().nullable(), [key]: z.array(item).max(500) }).strict();
const receivedAsset = itAssetSchema.omit({ branch_id: true, employee_id: true, quantity: true, status: true }).extend({
  price: z.number().min(0).max(9999999999.99).multipleOf(0.01), price_currency: z.string().regex(/^[A-Z]{3}$/),
  condition: z.string().trim().min(1).max(100), site: z.string().trim().min(1).max(255),
});
const status = z.object({ name: z.string().trim().min(1).max(100), system_state: z.enum(['inventory', 'active', 'maintenance', 'retired']),
  color: z.union([z.enum(['blue', 'green', 'amber', 'red', 'purple', 'slate']), z.string().regex(/^#[0-9a-fA-F]{6}$/)]), is_active: z.boolean() }).strict();
const category = z.object({
  id: z.string().min(1).max(100), name: z.string().trim().min(1).max(255), subType: z.string().max(255), trackingBadges: z.array(z.string().max(100)).max(20), keywords: z.array(z.string().max(255)).max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), tag: z.string().max(100).optional(), status: z.enum(['Active', 'Inactive']).optional(),
  manageQuantity: z.boolean().optional(), allowRequest: z.boolean().optional(), trackSerialNumber: z.boolean().optional(),
  trackWarranty: z.boolean().optional(), trackTagging: z.boolean().optional(), serialNumbersList: z.array(z.string().max(255)).max(1000).optional(),
  serialNumber: z.string().max(255).optional(), sellerName: z.string().max(255).optional(), invoiceRef: z.string().max(255).optional(),
  imageUrl: z.string().nullable().optional(), attachments: z.array(z.object({ name: z.string(), url: z.string(), size: z.number().optional(), type: z.string().optional() })).max(100).optional(),
}).strict();
const purchaseDetails = itAssetSchema.omit({ branch_id: true, employee_id: true, status: true, quantity: true, attachments: true }).extend({
  description: note.nullable().optional(), price: z.number().min(0).max(9999999999.99).multipleOf(0.01),
  price_currency: z.string().regex(/^[A-Z]{3}$/), photo_url: z.url().nullable().optional(),
});
const schemas: Record<string, z.ZodType> = {
  'post /it/assets': itAssetSchema,
  'patch /it/assets/{id}': itAssetSchema.partial(),
  'post /it/assets/import': assetImportSchema,
  'post /it/assets/assignments': z.union([batchAssignmentSchema, z.object({ employee_id: uuid, asset_tags: z.array(z.string().trim().min(1).max(100)).min(1).max(100) }).strict()]),
  'post /it/assets/returns': batchReturnSchema,
  'post /it/assets/assignments/{id}/return': z.object({ date, remark: note.min(1), return_note: note.optional(), attachments: attachments.optional() }).strict(),
  'patch /it/assets/assignments/{id}': z.object({ expected_revision: uuid, date: date.optional(), remark: note.optional(), assign_note: note.optional(), return_note: note.optional(), attachments: attachments.optional(), employee_id: uuid.optional(), asset_id: uuid.optional(), assign_for: assignmentFields.assign_for.optional(), to_date_never: z.boolean().optional(), to_date: date.nullable().optional() }).strict(),
  'delete /it/assets/assignments/{id}': z.object({ expected_revision: uuid, force: z.boolean().optional() }).strict(),
  'post /it/assets/transfers': assetChangeStatusSchema.extend({ asset_id: uuid }),
  'patch /it/assets/transfers/{id}': assetTransferEditSchema.partial().required({ expected_revision: true }),
  'put /it/assets/{id}/movement-plan': z.object({ expected_revision: uuid.nullable(), employee_id: uuid, date, remark: note }).strict(),
  'delete /it/assets/{id}/movement-plan': z.object({ expected_revision: uuid.nullable() }).strict(),
  'post /it/assets/requests': z.object({ kind: z.enum(['purchase', 'repair']), branch_id: uuid, category_id: z.string().min(1).max(100).optional(), asset_id: uuid.optional(), quantity: z.number().int().min(1).max(100), reason: note.min(1), estimated_cost: z.number().min(0).max(9999999999.99).multipleOf(0.01), currency: z.string().regex(/^[A-Z]{3}$/), required_date: date.nullable(), attachments: attachments.default([]), asset_name: z.string().min(1).max(255).optional(), specifications: note.min(1).optional(), requested_for: z.string().max(255).nullable().optional(), vendor_supplier: z.string().max(255).nullable().optional(), repair_work: note.nullable().optional().describe('Legacy API field; no longer shown on the repair form'), repair_accessories: z.string().max(1000).nullable().optional(), asset_details: purchaseDetails.optional().describe('Purchase inventory preview; model, description, vendor, currency and unit price must match the request') }).strict(),
  'post /it/assets/requests/{id}/decisions': z.object({ expected_revision: uuid, action: z.enum(AssetRequestAction), remark: note.min(1), actual_cost: z.number().min(0).max(9999999999.99).multipleOf(0.01).optional(), condition: z.string().trim().min(1).max(100).optional(), assets: z.array(receivedAsset).min(1).max(100).optional() }).strict(),
  'put /it/assets/approval-settings': z.object({ branch_id: uuid, expected_revision: uuid.nullable(), bu_user_id: uuid, finance_user_id: uuid, approval_mode: z.enum(['AND', 'OR']).optional() }).strict(),
  'post /it/assets/statuses': status,
  'put /it/assets/statuses/{id}': status.extend({ version: z.number().int().positive() }),
  'put /it/assets/tagging': z.object({ branch_id: uuid, version: z.string().nullable(), settings: taggingSettingsSchema }).strict(),
  'put /it/assets/categories': catalog('categories', category).extend({ tagging: z.object({ version: z.string().nullable(), settings: taggingSettingsSchema }).optional() }),
};
for (const [path, key] of [['conditions', 'conditions'], ['category-types', 'types'], ['purposes', 'purposes'], ['brands', 'brands'], ['status-types', 'statusTypes'], ['branch-models', 'models']]) {
  const item = ['conditions', 'category-types'].includes(path) ? option.extend({ name: z.string().trim().min(1).max(100) }) : option;
  schemas[`put /it/assets/${path}`] = path === 'branch-models' ? catalog(key, item).extend({ branch_id: uuid }) : catalog(key, item);
}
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
};
for (const name of ['categories', 'conditions', 'category-types', 'purposes', 'brands', 'status-types']) {
  assetQueryParameters[`get /it/assets/${name}`] = [branchQuery()];
}
