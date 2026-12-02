import { assetRequestTransitions } from '../services/asset-request-workflow.js';
import { AssetRequestStatus, AssetRequestAction } from '../constants/asset-request.enums.js';
import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { ForbiddenError, NotFoundError, ConflictError, ValidationError } from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../services/it-asset-access.js';
import {
    type AssetOrgScope,
    canAccessAssetInOrg,
    normalizeOrgName,
    trimNullableOrg,
} from '../services/asset-org-scope.js';
import { assetCategoriesFor, categoryFlag } from '../services/asset-category-policy.js';
import { assetCategoryId } from '../services/asset-category-membership.js';
import { activeAssetApprover } from '../services/asset-approval-settings.js';
import { itAssetService } from '../services/it-asset.service.js';
import { itAssetSchema } from '../../validators/it-asset.validator.js';

type Tx = Prisma.TransactionClient;
interface History {
    action: string;
    actor_id: string;
    actor_name: string;
    at: string;
    remark: string;
}
export interface AssetWorkflowRequest {
    id: string;
    kind: 'purchase' | 'repair';
    branch_id: string;
    employee_id: string | null;
    created_by: string;
    created_by_name: string;
    category_id: string;
    category_name: string;
    asset_id?: string;
    asset_name?: string;
    asset_tag?: string | null;
    repair_work?: string | null;
    repair_accessories?: string | null;
    asset_description?: string | null;
    asset_warranty_to?: string | null;
    asset_details?: z.infer<typeof assetDetailsSchema>;
    specifications?: string;
    requested_for?: string | null;
    vendor_supplier?: string | null;
    asset_serial_number?: string | null;
    asset_holder?: string | null;
    asset_condition?: string | null;
    asset_location?: string | null;
    quantity: number;
    reason: string;
    estimated_cost: number;
    currency: string;
    required_date: string | null;
    attachments: Array<{ name: string; url: string }>;
    status: AssetRequestStatus;
    revision: string;
    created_at: string;
    approval_mode?: 'AND' | 'OR';
    bu_user_id: string;
    bu_name: string;
    finance_user_id: string;
    finance_name: string;
    history: History[];
    inventory_ids?: string[];
    actual_cost?: number;
}
const attachment = z
    .object({
        name: z.string().trim().min(1).max(255),
        url: z.url().refine((url) => /^https?:\/\//i.test(url), 'Use an HTTP or HTTPS attachment URL'),
    })
    .strict();
const assetDetailsSchema = itAssetSchema
    .omit({ branch_id: true, employee_id: true, status: true, quantity: true, attachments: true })
    .extend({
        description: z.string().trim().max(2000).nullable().optional(),
        price: z.number().min(0).max(9999999999.99).multipleOf(0.01),
        price_currency: z.string().regex(/^[A-Z]{3}$/),
        photo_url: z
            .url()
            .refine((url) => /^https?:\/\//i.test(url), 'Use an HTTP or HTTPS photo URL')
            .nullable()
            .optional(),
    })
    .refine((value) => !value.warranty_from || !value.warranty_to || value.warranty_to >= value.warranty_from, {
        message: 'Warranty To must be on or after Warranty From',
        path: ['warranty_to'],
    });
const inputSchema = z
    .object({
        asset_details: assetDetailsSchema.optional(),
        kind: z.enum(['purchase', 'repair']),
        branch_id: z.uuid(),
        category_id: z.string().min(1).max(100).optional(),
        asset_id: z.uuid().optional(),
        quantity: z.number().int().min(1).max(100),
        reason: z.string().trim().min(1).max(2000),
        estimated_cost: z.number().min(0).max(9999999999.99).multipleOf(0.01),
        repair_work: z.string().trim().max(2000).nullable().optional(),
        repair_accessories: z.string().trim().max(1000).nullable().optional(),
        asset_name: z.string().trim().min(1).max(255).optional(),
        specifications: z.string().trim().min(1).max(2000).optional(),
        requested_for: z.string().trim().max(255).nullable().optional(),
        vendor_supplier: z.string().trim().max(255).nullable().optional(),
        currency: z
            .string()
            .trim()
            .regex(/^[A-Z]{3}$/),
        required_date: z.iso.date().nullable(),
        attachments: z.array(attachment).max(10).default([]),
    })
    .strict()
    .superRefine((input, context) => {
        if (input.kind === 'purchase') {
            if (input.repair_work !== undefined || input.repair_accessories !== undefined)
                context.addIssue({
                    code: 'custom',
                    path: ['repair_work'],
                    message: 'Repair details apply only to repair requests',
                });
            if (!input.asset_name)
                context.addIssue({
                    code: 'custom',
                    path: ['asset_name'],
                    message: 'Asset Model is required for purchase requests',
                });
            if (!input.specifications)
                context.addIssue({
                    code: 'custom',
                    path: ['specifications'],
                    message: 'Specifications are required for purchase requests',
                });
            if (input.asset_details) {
                if (
                    input.asset_details.name !== input.asset_name ||
                    input.asset_details.description !== input.specifications ||
                    (input.asset_details.vendor_supplier || null) !== (input.vendor_supplier || null)
                )
                    context.addIssue({
                        code: 'custom',
                        path: ['asset_details'],
                        message: 'Asset Model, remark and vendor must match the request',
                    });
                const total = Math.round(input.asset_details.price * input.quantity * 100) / 100;
                if (
                    Math.abs(total - input.estimated_cost) > 0.001 ||
                    input.asset_details.price_currency !== input.currency
                )
                    context.addIssue({
                        code: 'custom',
                        path: ['estimated_cost'],
                        message: 'Request total and currency must match the asset unit cost',
                    });
            }
        } else if (
            input.asset_details !== undefined ||
            input.asset_name !== undefined ||
            input.specifications !== undefined ||
            input.requested_for !== undefined
        ) {
            context.addIssue({
                code: 'custom',
                path: ['asset_id'],
                message: 'Repair asset information is loaded from the selected inventory asset',
            });
        }
    });
const decisionSchema = z
    .object({
        expected_revision: z.uuid(),
        action: z.enum(AssetRequestAction),
        remark: z.string().trim().min(1).max(2000),
        actual_cost: z.number().min(0).max(9999999999.99).multipleOf(0.01).optional(),
        assets: z
            .array(
                itAssetSchema.omit({ branch_id: true, employee_id: true, quantity: true, status: true }).extend({
                    price: z.number().min(0).max(9999999999.99).multipleOf(0.01),
                    price_currency: z.string().regex(/^[A-Z]{3}$/),
                    condition: z.string().trim().min(1).max(100),
                    site: z.string().trim().min(1).max(255),
                }),
            )
            .min(1)
            .max(100)
            .optional(),
        condition: z.string().trim().min(1).max(100).optional(),
    })
    .strict();

async function alert(tx: Tx, row: AssetWorkflowRequest, users: string[], title: string, message: string) {
    for (const userId of new Set(users))
        await tx.notifications.create({
            data: {
                title: `Asset request: ${title}`,
                message,
                type: 'info',
                source: 'system',
                entity_id: row.id,
                recipient_user_id: userId,
                branch_id: row.branch_id,
            },
        });
}
function view(
    row: AssetWorkflowRequest,
    userId: string,
    manager: boolean,
): AssetWorkflowRequest & {
    actions: AssetRequestAction[];
    transitions: Partial<Record<AssetRequestAction, AssetRequestStatus>>;
} {
    const next =
        row.status === AssetRequestStatus.PendingBU
            ? row.bu_user_id
            : row.status === AssetRequestStatus.PendingFinance
              ? row.finance_user_id
              : null;
    const role = row.bu_user_id === userId ? 'bu' : row.finance_user_id === userId ? 'finance' : null;
    const canApprove =
        row.created_by !== userId &&
        (row.approval_mode === 'OR'
            ? row.status === AssetRequestStatus.PendingEither &&
              !!role &&
              !row.history.some((event) => event.action === `${role}_approve` || event.action === `${role}_reject`)
            : next === userId);
    const transitions = assetRequestTransitions(row);
    const actions = (Object.keys(transitions) as AssetRequestAction[]).filter((action) => {
        if (action === AssetRequestAction.Approve || action === AssetRequestAction.Reject) return canApprove;
        if (action === AssetRequestAction.Cancel) return manager && row.created_by === userId;
        return manager;
    });
    return { ...row, actions, transitions: Object.fromEntries(actions.map((action) => [action, transitions[action]])) };
}

export async function assetRequestOptions(req: Request, res: Response, next: NextFunction) {
    try {
        const { branchId } = z.object({ branchId: z.uuid() }).strict().parse(req.query);
        const access = await requireAssetManagement(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        const categories = await assetCategoriesFor(prisma, branchId);
        const settings = await prisma.it_asset_approval_settings.findUnique({ where: { branch_id: branchId } });
        const branch = await prisma.branches.findFirst({ where: { id: branchId, deleted_at: null } });
        const requester = req.user?.employeeId
            ? await prisma.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null } })
            : null;
        res.json({
            success: true,
            data: {
                business_unit: branch?.name || '',
                approval_mode: settings?.approval_mode || 'AND',
                requester: requester ? `${requester.last_name} ${requester.first_name}` : req.user?.email || '',
                configured: !!settings,
                categories: (categories ?? [])
                    .filter(
                        (category) =>
                            category.status !== 'Inactive' && categoryFlag(category, 'allowRequest', 'Allow Request'),
                    )
                    .map((category) => ({
                        ...category,
                        id: category.id,
                        name: category.name,
                        manageQuantity: categoryFlag(category, 'manageQuantity', 'Manage Quantity'),
                    })),
            },
        });
    } catch (error) {
        requestError(error, next);
    }
}

function requestMatchesOrgName(scope: AssetOrgScope, value?: string | null) {
    const norm = normalizeOrgName(value);
    return Boolean(norm && (scope.departments.has(norm) || scope.divisions.has(norm)));
}

async function canAccessWorkflowRequestInOrg(tx: Tx, scope: AssetOrgScope, row: AssetWorkflowRequest) {
    if (!scope.restricted) return true;
    if (requestMatchesOrgName(scope, row.requested_for)) return true;
    if (!row.asset_id) return false;
    const asset = await tx.it_assets.findFirst({
        where: { id: row.asset_id, deleted_at: null },
        select: {
            employee_id: true,
            employees: { select: { id: true, department: true, division: true, reports_to: true, head_of_department_id: true } },
        },
    });
    return Boolean(asset && canAccessAssetInOrg(scope, asset, asset.employees));
}

export async function assetRequests(req: Request, res: Response, next: NextFunction) {
    try {
        const query = z
            .object({
                scope: z.enum(['management', 'approvals']).optional(),
                branchId: z.uuid().optional(),
                all: z.enum(['true']).optional(),
            })
            .strict()
            .parse(req.query);
        const access = await getAssetAccess(req);
        if (access.employeeOnly) throw new ForbiddenError('Employees have view-only asset access');
        const manager = !access.employeeOnly && !access.isChairperson && access.hasModule;
        if (req.method === 'GET') {
            // Every business unit at once: super admins only (Assets → All Business Units).
            const allBranches = query.scope === 'management' && query.all === 'true';
            if (allBranches && (!manager || !access.isSuperAdmin)) throw new ForbiddenError();
            if (
                query.scope === 'management' &&
                !allBranches &&
                (!manager ||
                    !query.branchId ||
                    !canAccessRecord(access, { branchId: query.branchId }, { allowOwn: false }))
            )
                throw new ForbiddenError();
            const records = await prisma.it_asset_requests.findMany({
                where:
                    query.scope === 'management'
                        ? allBranches ? {} : { branch_id: query.branchId! }
                        : {
                              OR: [
                                  { employee_id: req.user?.employeeId || '00000000-0000-0000-0000-000000000000' },
                                  { value: { contains: req.user!.id } },
                              ],
                          },
            });
            let scopedAssetIds: Set<string> | null = null;
            if (access.scopedByOrg && query.branchId) {
                const branchAssets = await prisma.it_assets.findMany({
                    where: { branch_id: query.branchId, deleted_at: null },
                    select: {
                        id: true,
                        employee_id: true,
                        employees: { select: { id: true, department: true, division: true, reports_to: true, head_of_department_id: true } },
                    },
                });
                scopedAssetIds = new Set(
                    branchAssets.filter((asset) => canAccessAssetInOrg(access.orgScope, asset, asset.employees)).map((a) => a.id),
                );
            }
            const inOrg = (row: AssetWorkflowRequest) =>
                !access.scopedByOrg ||
                requestMatchesOrgName(access.orgScope, row.requested_for) ||
                Boolean(row.asset_id && scopedAssetIds?.has(row.asset_id));
            const rows = records
                .map((record) => JSON.parse(record.value) as AssetWorkflowRequest)
                .filter(
                    (row) =>
                        query.scope === 'management'
                            ? inOrg(row) || row.created_by === req.user!.id
                            : row.created_by === req.user!.id ||
                              row.bu_user_id === req.user!.id ||
                              row.finance_user_id === req.user!.id,
                );
            const permitted = rows.map((row) =>
                view(
                    row,
                    req.user!.id,
                    manager && canAccessRecord(access, { branchId: row.branch_id }, { allowOwn: false }) && inOrg(row),
                ),
            );
            res.json({ success: true, data: permitted.sort((a, b) => b.created_at.localeCompare(a.created_at)) });
            return;
        }
        await requireAssetManagement(req);
        const input = inputSchema.parse(req.body);
        if (!canAccessRecord(access, { branchId: input.branch_id }, { allowOwn: false })) throw new ForbiddenError();
        const data = await prisma.$transaction(
            async (tx) => {
                const employee = req.user?.employeeId
                    ? await tx.employees.findFirst({
                          where: { id: req.user.employeeId, deleted_at: null, status: 'active' },
                      })
                    : null;
                const branch = await tx.branches.findFirst({
                    where: { id: input.branch_id, deleted_at: null, status: 'active' },
                });
                if (!branch) throw new ValidationError('Select an active business unit');
                const config = await tx.it_asset_approval_settings.findUnique({
                    where: { branch_id: input.branch_id },
                });
                if (!config)
                    throw new ValidationError(
                        'Configure BU and Finance approvers for this business unit before submitting',
                    );
                if (
                    config.bu_user_id === config.finance_user_id ||
                    [config.bu_user_id, config.finance_user_id].includes(req.user!.id)
                )
                    throw new ForbiddenError(
                        'Requesters cannot approve their own requests; configure independent BU and Finance approvers',
                    );
                const bu = await activeAssetApprover(tx, config.bu_user_id),
                    finance = await activeAssetApprover(tx, config.finance_user_id);
                const categories = await assetCategoriesFor(tx, input.branch_id);
                let categoryId = input.category_id;
                let assetDetails: Partial<AssetWorkflowRequest> = {};
                let requestedFor = trimNullableOrg(input.requested_for);
                if (input.kind === 'purchase' && access.scopedByOrg) {
                    if (!access.orgScope.departments.size && !access.orgScope.divisions.size)
                        throw new ForbiddenError('Assign your department or division before submitting requests');
                    if (requestedFor && !requestMatchesOrgName(access.orgScope, requestedFor))
                        throw new ForbiddenError('You can only request purchases within your department or division');
                    if (!requestedFor && access.orgScope.departmentNames.length === 1)
                        requestedFor = access.orgScope.departmentNames[0];
                    else if (!requestedFor && !access.orgScope.departmentNames.length && access.orgScope.divisionNames.length === 1)
                        requestedFor = access.orgScope.divisionNames[0];
                }
                if (input.kind === 'repair') {
                    if (!input.asset_id || input.quantity !== 1)
                        throw new ValidationError('Select one existing asset for repair');
                    const current = await tx.it_assets.findFirst({
                        where: { id: input.asset_id, branch_id: input.branch_id, deleted_at: null },
                        include: {
                            employees: {
                                select: { id: true, department: true, division: true, reports_to: true, head_of_department_id: true },
                            },
                        },
                    });
                    if (!current || ['retired', 'maintenance'].includes(current.status))
                        throw new ValidationError(
                            'Select an existing asset that is not retired or already under repair in this business unit',
                        );
                    if (access.scopedByOrg && !canAccessAssetInOrg(access.orgScope, current, current.employees))
                        throw new ForbiddenError('You can only request repairs for assets in your department or division');
                    categoryId = assetCategoryId(current, categories ?? []);
                    const holder = current.employee_id
                        ? await tx.employees.findFirst({ where: { id: current.employee_id, deleted_at: null } })
                        : null;
                    assetDetails = {
                        asset_id: current.id,
                        asset_name: current.name,
                        asset_tag: current.asset_tag,
                        asset_serial_number: current.serial_number,
                        asset_condition: current.condition,
                        asset_location: current.site,
                        asset_description: current.description,
                        asset_warranty_to: current.warranty_to?.toISOString().slice(0, 10) || null,
                        asset_details: {
                            name: current.name,
                            type: current.type,
                            category: current.category,
                            use_for: current.use_for,
                            lifecycle_years: current.lifecycle_years,
                            vendor_supplier: current.vendor_supplier,
                            price: Number(current.price || 0),
                            price_currency: current.price_currency || 'USD',
                            warranty_years: current.warranty_years,
                            warranty_from: current.warranty_from?.toISOString().slice(0, 10) || null,
                            warranty_to: current.warranty_to?.toISOString().slice(0, 10) || null,
                            asset_tag: current.asset_tag,
                            serial_number: current.serial_number,
                            condition: current.condition,
                            site: current.site,
                            description: current.description,
                            purchase_date: current.purchase_date?.toISOString().slice(0, 10) || null,
                            photo_url: current.photo_url,
                        },
                        asset_holder: holder ? `${holder.last_name} ${holder.first_name}` : null,
                    };
                    const open = await tx.it_asset_requests.findMany({ where: { branch_id: input.branch_id } });
                    if (
                        open.some((item) => {
                            const row = JSON.parse(item.value);
                            return (
                                row.kind === 'repair' &&
                                row.asset_id === current.id &&
                                ![
                                    AssetRequestStatus.Completed,
                                    AssetRequestStatus.Cancelled,
                                    AssetRequestStatus.Rejected,
                                ].includes(row.status)
                            );
                        })
                    )
                        throw new ConflictError('This asset already has an open repair request');
                } else if (input.asset_id)
                    throw new ValidationError('Purchase requests cannot reference an existing asset');
                const category = categories?.find((item) => item.id === categoryId);
                if (
                    !category ||
                    category.status === 'Inactive' ||
                    !categoryFlag(category, 'allowRequest', 'Allow Request')
                )
                    throw new ValidationError('Requests are disabled for this category');
                if (
                    input.asset_details &&
                    (input.asset_details.category !== category.name ||
                        (input.asset_details.type || '') !== (category.subType || ''))
                )
                    throw new ValidationError('Asset details must match the selected category and type');
                if (input.quantity > 1 && !categoryFlag(category, 'manageQuantity', 'Manage Quantity'))
                    throw new ValidationError('Request one unit for this category');
                const row: AssetWorkflowRequest = {
                    id: randomUUID(),
                    kind: input.kind,
                    branch_id: input.branch_id,
                    employee_id: employee?.id || null,
                    created_by: req.user!.id,
                    created_by_name: employee
                        ? `${employee.last_name} ${employee.first_name}`
                        : req.user?.email || req.user!.id,
                    category_id: category.id,
                    category_name: category.name,
                    ...assetDetails,
                    ...(input.kind === 'repair'
                        ? {
                              repair_work: input.repair_work || null,
                              repair_accessories: input.repair_accessories || null,
                          }
                        : {}),
                    ...(input.kind === 'purchase'
                        ? {
                              asset_name: input.asset_name,
                              specifications: input.specifications,
                              requested_for: requestedFor || null,
                              ...(input.asset_details ? { asset_details: input.asset_details } : {}),
                          }
                        : {}),
                    vendor_supplier: input.vendor_supplier || null,
                    quantity: input.quantity,
                    reason: input.reason,
                    estimated_cost: input.estimated_cost,
                    currency: input.currency,
                    required_date: input.required_date,
                    attachments: input.attachments,
                    status:
                        config.approval_mode === 'OR' ? AssetRequestStatus.PendingEither : AssetRequestStatus.PendingBU,
                    approval_mode: config.approval_mode === 'OR' ? 'OR' : 'AND',
                    revision: randomUUID(),
                    created_at: new Date().toISOString(),
                    bu_user_id: bu.id,
                    bu_name: bu.name,
                    finance_user_id: finance.id,
                    finance_name: finance.name,
                    history: [
                        {
                            action: 'submitted',
                            actor_id: req.user!.id,
                            actor_name: req.user?.email || req.user!.id,
                            at: new Date().toISOString(),
                            remark: input.reason,
                        },
                    ],
                };
                await tx.it_asset_requests.create({
                    data: {
                        id: row.id,
                        branch_id: row.branch_id,
                        employee_id: row.employee_id,
                        value: JSON.stringify(row),
                    },
                });
                await alert(
                    tx,
                    row,
                    row.approval_mode === 'OR' ? [bu.id, finance.id] : [bu.id],
                    row.approval_mode === 'OR' ? 'BU or Finance approval required' : 'BU approval required',
                    `${row.created_by_name} submitted a ${row.kind} request for ${row.quantity} ${row.category_name}.`,
                );
                return view(row, req.user!.id, true);
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 },
        );
        res.status(201).json({ success: true, data });
    } catch (error) {
        requestError(error, next);
    }
}

export async function decideAssetRequest(req: Request, res: Response, next: NextFunction) {
    try {
        const id = z.uuid().parse(req.params.requestId),
            input = decisionSchema.parse(req.body);
        const access = await getAssetAccess(req);
        if (access.employeeOnly) throw new ForbiddenError('Employees have view-only asset access');
        const data = await prisma.$transaction(
            async (tx) => {
                const record = await tx.it_asset_requests.findUnique({ where: { id } });
                if (!record) throw new NotFoundError('Asset request not found');
                const row = JSON.parse(record.value) as AssetWorkflowRequest;
                const manager =
                    access.hasModule &&
                    !access.isChairperson &&
                    canAccessRecord(access, { branchId: row.branch_id }, { allowOwn: false }) &&
                    (!access.scopedByOrg || (await canAccessWorkflowRequestInOrg(tx, access.orgScope, row)));
                if (!row.kind)
                    throw new ValidationError(
                        'Legacy stock requests are read-only; create a purchase or repair request',
                    );
                if (row.revision !== input.expected_revision)
                    throw new ConflictError('Request changed. Refresh and try again');
                const actions = view(row, req.user!.id, manager).actions;
                if (!actions.includes(input.action))
                    throw new ForbiddenError('This action is not permitted at the current approval stage');
                const nextStatus = assetRequestTransitions(row)[input.action];
                if (!nextStatus) throw new ForbiddenError('This action is not permitted at the current approval stage');
                const updated = { ...row, status: nextStatus, history: [...row.history] };
                const at = new Date().toISOString();
                const actor = req.user?.email || req.user!.id;
                if (input.action === AssetRequestAction.Approve || input.action === AssetRequestAction.Reject) {
                    await activeAssetApprover(tx, req.user!.id);
                    if (row.created_by === req.user!.id || row.bu_user_id === row.finance_user_id)
                        throw new ForbiddenError('Self-approval is not allowed');
                    const role = req.user!.id === row.bu_user_id ? 'bu' : 'finance';
                    if (row.approval_mode === 'OR') {
                        const otherId = role === 'bu' ? row.finance_user_id : row.bu_user_id;
                        if (updated.status !== AssetRequestStatus.Rejected)
                            await alert(
                                tx,
                                row,
                                [otherId],
                                updated.status === AssetRequestStatus.Approved
                                    ? 'approved by other approver'
                                    : 'Your approval is still required',
                                `${role === 'bu' ? 'BU' : 'Finance'} ${input.action === AssetRequestAction.Approve ? 'approved' : 'declined'} the ${row.kind} request for ${row.category_name}. ${input.remark}`,
                            );
                    }
                    updated.history.push({
                        action: `${role}_${input.action}`,
                        actor_id: req.user!.id,
                        actor_name: actor,
                        at,
                        remark: input.remark,
                    });
                    if (updated.status === AssetRequestStatus.PendingFinance) {
                        await activeAssetApprover(tx, row.finance_user_id);
                        await alert(
                            tx,
                            row,
                            [row.finance_user_id],
                            'Finance approval required',
                            `BU approved the ${row.kind} request for ${row.category_name}. Budget: ${row.currency} ${row.estimated_cost}.`,
                        );
                    }
                } else {
                    if (input.action === AssetRequestAction.Receive) {
                        if (!input.assets || input.assets.length !== row.quantity)
                            throw new ValidationError(`Provide inventory details for all ${row.quantity} units`);
                        const total = input.assets.reduce((sum, item) => sum + Number(item.price ?? 0), 0);
                        if (total > row.estimated_cost + 0.001)
                            throw new ValidationError(
                                'Received cost exceeds the approved budget; submit a new request for budget changes',
                            );
                        const categories = await assetCategoriesFor(tx, row.branch_id);
                        const category = categories?.find((item) => item.id === row.category_id);
                        if (!category || category.status === 'Inactive')
                            throw new ConflictError('The purchase category is no longer active');
                        for (const item of input.assets)
                            if (item.price_currency !== row.currency)
                                throw new ValidationError('Inventory currency must match the approved request');
                        updated.inventory_ids = await itAssetService.receiveApprovedPurchase(
                            tx,
                            row.branch_id,
                            category.name,
                            input.assets,
                            actor,
                        );
                        updated.actual_cost = total;
                    }
                    if (
                        input.action === AssetRequestAction.StartRepair ||
                        input.action === AssetRequestAction.CompleteRepair
                    ) {
                        if (!row.asset_id) throw new ValidationError('Repair asset is missing');
                        if (
                            input.action === AssetRequestAction.CompleteRepair &&
                            (input.actual_cost === undefined || !input.condition)
                        )
                            throw new ValidationError('Actual repair cost and condition are required');
                        if (input.actual_cost !== undefined && input.actual_cost > row.estimated_cost)
                            throw new ValidationError('Repair cost exceeds the approved budget');
                        await itAssetService.changeRepairState(
                            tx,
                            row.asset_id,
                            row.branch_id,
                            input.action === AssetRequestAction.StartRepair,
                            actor,
                            input.condition,
                        );
                        if (input.actual_cost !== undefined) updated.actual_cost = input.actual_cost;
                    }
                    updated.history.push({
                        action: input.action,
                        actor_id: req.user!.id,
                        actor_name: actor,
                        at,
                        remark: input.remark,
                    });
                }
                updated.revision = randomUUID();
                const saved = await tx.it_asset_requests.updateMany({
                    where: { id, value: record.value },
                    data: { value: JSON.stringify(updated) },
                });
                if (saved.count !== 1) throw new ConflictError('Request changed. Refresh and try again');
                await alert(
                    tx,
                    updated,
                    [row.created_by],
                    updated.status.replace(/_/g, ' '),
                    `${row.kind} request for ${row.category_name}: ${input.remark}`,
                );
                if (
                    [
                        AssetRequestStatus.Cancelled,
                        AssetRequestStatus.Rejected,
                        AssetRequestStatus.Received,
                        AssetRequestStatus.Completed,
                    ].includes(updated.status)
                )
                    await alert(
                        tx,
                        updated,
                        [row.bu_user_id, row.finance_user_id].filter(
                            (user) => user !== req.user!.id && user !== row.created_by,
                        ),
                        updated.status,
                        `${row.kind} request for ${row.category_name}: ${input.remark}`,
                    );
                return view(updated, req.user!.id, manager);
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 },
        );
        res.json({ success: true, data });
    } catch (error) {
        requestError(error, next);
    }
}
function requestError(error: unknown, next: NextFunction) {
    if (error instanceof z.ZodError) return next(new ValidationError('Invalid asset request', error.flatten()));
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
        return next(new ConflictError('Request changed. Refresh and try again'));
    next(error);
}
