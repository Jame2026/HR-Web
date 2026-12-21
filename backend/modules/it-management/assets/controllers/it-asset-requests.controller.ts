import {
    getAssetRequestOptions,
    listAssetRequests,
    createAssetRequest,
    applyAssetRequestDecision,
} from '../services/asset-request.service.js';
import { AssetRequestStatus, AssetRequestAction } from '../constants/asset-request.enums.js';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { ForbiddenError, ConflictError, ValidationError } from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../services/it-asset-access.js';
import { prisma } from '../../../../config/database.js';
import { readableRequestModules } from '../../../approval-flows/services/request-access.js';
import { validateRecordFiles } from '../services/asset-files.js';
import { itAssetSchema } from '../../validators/it-asset.validator.js';

interface History {
    action: string;
    actor_id: string;
    actor_name: string;
    at: string;
    remark: string;
}
export interface AssetWorkflowRequest {
    id: string;
    approval_instance_id?: string;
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
    .refine(
        (value) => !value.warranty_from || !value.warranty_to || value.warranty_to >= value.warranty_from,
        {
            message: 'Warranty To must be on or after Warranty From',
            path: ['warranty_to'],
        }
    );
const inputSchema = z
    .object({
        asset_details: assetDetailsSchema.optional().describe('Purchase inventory preview; model, description, vendor, currency and unit price must match the request'),
        kind: z.enum(['purchase', 'repair']),
        branch_id: z.uuid(),
        category_id: z.string().min(1).max(100).optional(),
        asset_id: z.uuid().optional(),
        quantity: z.number().int().min(1).max(100),
        reason: z.string().trim().min(1).max(2000),
        estimated_cost: z.number().min(0).max(9999999999.99).multipleOf(0.01),
        repair_work: z.string().trim().max(2000).nullable().optional().describe('Legacy API field; no longer shown on the repair form'),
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
                itAssetSchema
                    .omit({ branch_id: true, employee_id: true, quantity: true, status: true })
                    .extend({
                        price: z.number().min(0).max(9999999999.99).multipleOf(0.01),
                        price_currency: z.string().regex(/^[A-Z]{3}$/),
                        condition: z.string().trim().min(1).max(100),
                        site: z.string().trim().min(1).max(255),
                    })
            )
            .min(1)
            .max(100)
            .optional(),
        condition: z.string().trim().min(1).max(100).optional(),
    })
    .strict();

export { inputSchema as assetRequestInputSchema, decisionSchema as assetRequestDecisionSchema };
export type AssetRequestInput = z.infer<typeof inputSchema>;
export type AssetRequestDecisionInput = z.infer<typeof decisionSchema>;

/**
 * Returns request options for an authorized business unit.
 */
export async function assetRequestOptions(req: Request, res: Response, next: NextFunction) {
    try {
        const { branchId } = z.object({ branchId: z.uuid() }).strict().parse(req.query);
        const access = await requireAssetManagement(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        const data = await getAssetRequestOptions(branchId, req.user!);
        res.json({ success: true, data });
    } catch (error) {
        requestError(error, next);
    }
}

/**
 * Validates list or submission input before delegating request rules to the service.
 */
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
        const access = req.method === 'GET' ? await getAssetAccess(req) : await requireAssetManagement(req);
        const assetViewer = req.method === 'GET' && query.scope !== 'management' && access.employeeOnly &&
            (await readableRequestModules(prisma, req.user!.employeeId)).some(module => module.startsWith('asset_'));
        if (access.employeeOnly && !assetViewer) throw new ForbiddenError('Employees have view-only asset access');
        if (req.method === 'GET') {
            const data = await listAssetRequests(query, access, req.user!);
            res.json({ success: true, data });
            return;
        }
        const input = inputSchema.parse(req.body);
        if (!canAccessRecord(access, { branchId: input.branch_id }, { allowOwn: false })) throw new ForbiddenError();
        const photo = input.asset_details?.photo_url;
        const files = photo ? [...input.attachments, { url: photo }] : input.attachments;
        if (input.kind === 'repair') {
            await validateRecordFiles(req, 'repairs', input.asset_id, files);
        } else {
            await validateRecordFiles(req, 'purchases', undefined, files);
        }
        const data = await createAssetRequest(input, access, req.user!);
        res.status(201).json({ success: true, data });
    } catch (error) {
        requestError(error, next);
    }
}

/**
 * Validates an approval or fulfillment decision and delegates its transactional changes.
 */
export async function decideAssetRequest(req: Request, res: Response, next: NextFunction) {
    try {
        const id = z.uuid().parse(req.params.id);
        const input = decisionSchema.parse(req.body);
        if (input.action !== AssetRequestAction.Receive && input.assets !== undefined)
            throw new ValidationError('Inventory items are only accepted when receiving a purchase');
        if (input.action !== AssetRequestAction.CompleteRepair &&
            (input.actual_cost !== undefined || input.condition !== undefined))
            throw new ValidationError('Actual cost and condition apply only to repair completion');
        const access = await getAssetAccess(req);
        if (!access.canActOnAssetRequest) throw new ForbiddenError('Asset requests are read-only for this account');
        const data = await applyAssetRequestDecision(id, input, access, req.user!);
        res.json({ success: true, data });
    } catch (error) {
        requestError(error, next);
    }
}

/**
 * Converts validation and concurrent-write errors into the existing request API responses.
 */
function requestError(error: unknown, next: NextFunction) {
    if (error instanceof z.ZodError)
        return next(new ValidationError('Invalid asset request', error.flatten()));
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
        return next(new ConflictError('Request changed. Refresh and try again'));
    next(error);
}
