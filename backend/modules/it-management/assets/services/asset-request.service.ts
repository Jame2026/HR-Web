import { randomUUID } from 'node:crypto';
import { Prisma, type employees } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import {
    ForbiddenError,
    NotFoundError,
    ConflictError,
    ValidationError,
} from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { assetRequestTransitions } from './asset-request-workflow.js';
import { AssetRequestStatus, AssetRequestAction } from '../constants/asset-request.enums.js';
import {
    type AssetOrgScope,
    canAccessAssetInOrg,
    normalizeOrgName,
    trimNullableOrg,
} from './asset-org-scope.js';
import { assetCategoriesFor, categoryFlag, type AssetCategoryPolicy } from './asset-category-policy.js';
import { assetCategoryId } from './asset-category-membership.js';
import { activeAssetApprover } from './asset-approval-settings.js';
import { recordApprovalDecision, findRequestApproval, findMatchingApprovalAssignment, prepareRequestApproval, startRequestApproval } from '../../../approval-flows/services/approval-flow.service.js';
import { applyAssetApproval, assetApprovalModule, assetApprovalTransitions, matchesAssetApproval } from './asset-global-approval.js';
import { itAssetService } from './it-asset.service.js';
import { notifyRequestCc, readableRequestModules } from '../../../approval-flows/services/request-access.js';
import type { getAssetAccess } from './it-asset-access.js';
import type {
    AssetWorkflowRequest,
    AssetRequestInput,
    AssetRequestDecisionInput,
} from '../controllers/it-asset-requests.controller.js';

type Tx = Prisma.TransactionClient;
type AssetAccess = Awaited<ReturnType<typeof getAssetAccess>>;
interface RequestActor {
    id: string;
    email?: string;
    employeeId?: string | null;
}
export interface AssetRequestFilters {
    scope?: 'management' | 'approvals';
    branchId?: string;
    all?: 'true';
}

/**
 * Sends one request notification per recipient inside the current transaction.
 */
async function notifyRequestUsers(
    tx: Tx,
    row: AssetWorkflowRequest,
    users: string[],
    title: string,
    message: string
) {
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
function isRequester(row: AssetWorkflowRequest, user: RequestActor) {
    return row.created_by === user.id || (!!user.employeeId && row.employee_id === user.employeeId);
}

/**
 * Projects request actions from the approval stage and caller permissions.
 */
function buildRequestView(
    row: AssetWorkflowRequest,
    user: RequestActor,
    manager: boolean
): AssetWorkflowRequest & {
    actions: AssetRequestAction[];
    transitions: Partial<Record<AssetRequestAction, AssetRequestStatus>>;
} {
    const userId = user.id;
    let nextApproverId: string | null = null;
    if (row.status === AssetRequestStatus.PendingBU) nextApproverId = row.bu_user_id;
    if (row.status === AssetRequestStatus.PendingFinance) nextApproverId = row.finance_user_id;
    let approverRole: 'bu' | 'finance' | null = null;
    if (row.bu_user_id === userId) approverRole = 'bu';
    else if (row.finance_user_id === userId) approverRole = 'finance';
    const canApprove =
        !isRequester(row, user) &&
        (row.approval_mode === 'OR'
            ? row.status === AssetRequestStatus.PendingEither &&
              !!approverRole &&
              !row.history.some(
                  (event) =>
                      event.action === `${approverRole}_approve` || event.action === `${approverRole}_reject`
              )
            : nextApproverId === userId);
    const transitions = assetRequestTransitions(row);
    const actions = (Object.keys(transitions) as AssetRequestAction[]).filter((action) => {
        if (action === AssetRequestAction.Approve || action === AssetRequestAction.Reject) return canApprove;
        if (action === AssetRequestAction.Cancel) return manager && row.created_by === userId;
        return manager;
    });
    return {
        ...row,
        actions,
        transitions: Object.fromEntries(actions.map((action) => [action, transitions[action]])),
    };
}

/**
 * Checks whether the request organization belongs to the caller department or division.
 */
function requestMatchesOrgName(scope: AssetOrgScope, value?: string | null) {
    const norm = normalizeOrgName(value);
    return Boolean(norm && (scope.departments.has(norm) || scope.divisions.has(norm)));
}

/**
 * Checks request organization access using the requested organization or current repair asset.
 */
async function canAccessWorkflowRequestInOrg(tx: Tx, scope: AssetOrgScope, row: AssetWorkflowRequest) {
    if (!scope.restricted) return true;
    if (row.kind === 'purchase') return requestMatchesOrgName(scope, row.requested_for);
    if (!row.asset_id) return false;
    const asset = await tx.it_assets.findFirst({
        where: { id: row.asset_id, branch_id: row.branch_id, deleted_at: null },
        select: {
            employee_id: true,
            employees: {
                select: {
                    id: true,
                    department: true,
                    division: true,
                    reports_to: true,
                    head_of_department_id: true,
                },
            },
        },
    });
    return Boolean(asset && canAccessAssetInOrg(scope, asset, asset.employees));
}

/**
 * Loads request categories and approval context after the controller verifies management access.
 */
export async function getAssetRequestOptions(branchId: string, user: RequestActor) {
    const categories = await assetCategoriesFor(prisma, branchId);
    const settings = await prisma.it_asset_approval_settings.findUnique({ where: { branch_id: branchId } });
    const branch = await prisma.branches.findFirst({ where: { id: branchId, deleted_at: null, status: 'active' } });
    const requester = user.employeeId
        ? await prisma.employees.findFirst({ where: { id: user.employeeId, deleted_at: null } })
        : null;
    const globalApprovals = branch ? await Promise.all((['purchase', 'repair'] as const).map(async kind => {
        const match = await findMatchingApprovalAssignment(prisma, {
            module: assetApprovalModule(kind), employeeId: requester?.id ?? null, businessUnit: branch.company_name || branch.name,
        });
        return [kind, !!match] as const;
    })) : [];
    return {
        business_unit: branch?.name || '',
        approval_mode: settings?.approval_mode || 'AND',
        requester: requester ? `${requester.last_name} ${requester.first_name}` : user.email || '',
        configured: !!settings,
        global_approvals: Object.fromEntries(globalApprovals),
        categories: (categories ?? [])
            .filter(
                (category) =>
                    category.status !== 'Inactive' && categoryFlag(category, 'allowRequest', 'Allow Request')
            )
            .map((category) => ({
                ...category,
                id: category.id,
                name: category.name,
                manageQuantity: categoryFlag(category, 'manageQuantity', 'Manage Quantity'),
            })),
    };
}

/**
 * Lists only requests visible to the caller and includes actions allowed at the current approval stage.
 */
export async function listAssetRequests(query: AssetRequestFilters, access: AssetAccess, user: RequestActor) {
    const manager = !access.employeeOnly && !access.isChairperson && access.hasModule;
    /**
     * Every business unit at once: super admins only (Assets → All Business Units).
     */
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
    const approvals = await prisma.approval_instances.findMany({
        where: {
            module: { in: ['asset_purchase', 'asset_repair'] },
            OR: [{ participant_user_ids: { has: user.id } }, { requester_user_ids: { has: user.id } }],
        },
        select: { id: true, request_id: true, module: true, branch_id: true, employee_id: true, status: true, flow_snapshot: true, decisions: true },
    });
    const approvalByRequest = new Map(approvals.map(approval => [approval.request_id, approval]));
    const readableKinds = query.scope === 'management' ? new Set<string>()
        : new Set((await readableRequestModules(prisma, user.employeeId)).flatMap(module => {
            if (module === 'asset_purchase') return ['purchase'];
            return module === 'asset_repair' ? ['repair'] : [];
        }));
    const readable = (row: AssetWorkflowRequest) => Boolean(row.kind && readableKinds.has(row.kind));
    const ownScope = access.employeeOnly ? { id: { in: [...approvalByRequest.keys()] } } : {
        OR: [
            { employee_id: user.employeeId || '00000000-0000-0000-0000-000000000000' },
            { value: { contains: user.id } },
            ...(approvalByRequest.size ? [{ id: { in: [...approvalByRequest.keys()] } }] : []),
        ],
    };
    const personalScope = readableKinds.size ? {} : ownScope;
    const records = await prisma.it_asset_requests.findMany({
        where:
            query.scope === 'management'
                ? allBranches
                    ? {}
                    : { branch_id: query.branchId! }
                : personalScope,
    });
    let scopedAssetIds: Set<string> | null = null;
    if (access.scopedByOrg && query.branchId) {
        const branchAssets = await prisma.it_assets.findMany({
            where: { branch_id: query.branchId, deleted_at: null },
            select: {
                id: true,
                employee_id: true,
                employees: {
                    select: {
                        id: true,
                        department: true,
                        division: true,
                        reports_to: true,
                        head_of_department_id: true,
                    },
                },
            },
        });
        scopedAssetIds = new Set(
            branchAssets
                .filter((asset) => canAccessAssetInOrg(access.orgScope, asset, asset.employees))
                .map((a) => a.id)
        );
    }
    const inOrg = (row: AssetWorkflowRequest) =>
        !access.scopedByOrg ||
        (row.kind === 'repair'
            ? Boolean(row.asset_id && scopedAssetIds?.has(row.asset_id))
            : requestMatchesOrgName(access.orgScope, row.requested_for));
    const linkedApproval = (row: AssetWorkflowRequest) => {
        const approval = approvalByRequest.get(row.id);
        return approval && matchesAssetApproval(row, approval) ? approval : undefined;
    };
    const legacyReviewer = (row: AssetWorkflowRequest) =>
        !row.approval_instance_id && access.canActOnAssetRequest &&
        (access.isSuperAdmin || (!!access.branchId && access.branchId === row.branch_id)) &&
        (row.bu_user_id === user.id || row.finance_user_id === user.id);
    const rows = records
        .flatMap(record => {
            const row = JSON.parse(record.value) as AssetWorkflowRequest;
            return row.id === record.id && row.branch_id === record.branch_id && (!row.kind || row.employee_id === record.employee_id)
                ? [row] : [];
        })
        .filter((row) =>
            query.scope === 'management'
                ? inOrg(row) || row.created_by === user.id
                : linkedApproval(row) || row.created_by === user.id || legacyReviewer(row) || readable(row)
        );
    const permitted = rows.map((row) => {
        const approval = linkedApproval(row);
        const view = buildRequestView(
            row,
            user,
            manager && canAccessRecord(access, { branchId: row.branch_id }, { allowOwn: false }) && inOrg(row)
        );
        if (approval && access.canActOnAssetRequest && !isRequester(row, user) && row.status === AssetRequestStatus.PendingApproval) {
            const transitions = assetApprovalTransitions(approval, { userId: user.id, employeeId: user.employeeId ?? null });
            return { ...view, transitions, actions: Object.keys(transitions) as AssetRequestAction[], can_view_approval: true };
        }
        return { ...view, can_view_approval: !!access.isSuperAdmin || !!approval || (readable(row) && !!row.approval_instance_id) };
    });
    return permitted.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/**
 * Loads the repair asset from inventory and rejects duplicate open repair requests.
 */
async function loadRepairRequestAsset(
    tx: Tx,
    input: AssetRequestInput,
    access: AssetAccess,
    categories: Awaited<ReturnType<typeof assetCategoriesFor>>
) {
    let categoryId = input.category_id;
    let assetDetails: Partial<AssetWorkflowRequest> = {};
    if (!input.asset_id || input.quantity !== 1)
        throw new ValidationError('Select one existing asset for repair');
    const current = await tx.it_assets.findFirst({
        where: { id: input.asset_id, branch_id: input.branch_id, deleted_at: null },
        include: {
            employees: {
                select: {
                    id: true,
                    department: true,
                    division: true,
                    reports_to: true,
                    head_of_department_id: true,
                },
            },
        },
    });
    if (!current || ['retired', 'maintenance'].includes(current.status))
        throw new ValidationError(
            'Select an existing asset that is not retired or already under repair in this business unit'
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
    return { categoryId, assetDetails };
}

/**
 * Verifies the submission business unit and loads independent active approvers.
 */
async function loadSubmissionApprovers(tx: Tx, branchId: string, userId: string) {
    const config = await tx.it_asset_approval_settings.findUnique({
        where: { branch_id: branchId },
    });
    if (!config)
        throw new ValidationError(
            'Configure BU and Finance approvers for this business unit before submitting'
        );
    if (
        config.bu_user_id === config.finance_user_id ||
        [config.bu_user_id, config.finance_user_id].includes(userId)
    )
        throw new ForbiddenError(
            'Requesters cannot approve their own requests; configure independent BU and Finance approvers'
        );
    const bu = await activeAssetApprover(tx, config.bu_user_id, branchId),
        finance = await activeAssetApprover(tx, config.finance_user_id, branchId);
    return { config, bu, finance };
}

/**
 * Resolves the purchase organization while enforcing department and division scope.
 */
function resolveRequestedOrganization(input: AssetRequestInput, access: AssetAccess) {
    const requestedFor = trimNullableOrg(input.requested_for);
    if (input.kind !== 'purchase' || !access.scopedByOrg) return requestedFor;
    const scope = access.orgScope;
    if (!scope.departments.size && !scope.divisions.size)
        throw new ForbiddenError('Assign your department or division before submitting requests');
    if (requestedFor && !requestMatchesOrgName(scope, requestedFor))
        throw new ForbiddenError('You can only request purchases within your department or division');
    if (requestedFor) return requestedFor;
    if (scope.departmentNames.length === 1) return scope.departmentNames[0];
    if (!scope.departmentNames.length && scope.divisionNames.length === 1) return scope.divisionNames[0];
    return null;
}

/**
 * Checks category availability, purchase details, and allowed request quantity.
 */
function validateRequestCategory(
    categories: AssetCategoryPolicy[] | null,
    categoryId: string | undefined,
    input: AssetRequestInput
) {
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
    return category;
}

interface RequestSubmission {
    user: RequestActor;
    employee: Pick<employees, 'id' | 'first_name' | 'last_name'> | null;
    approvers: Awaited<ReturnType<typeof loadSubmissionApprovers>> | null;
    category: AssetCategoryPolicy;
    assetDetails: Partial<AssetWorkflowRequest>;
    requestedFor: string | null;
}

/**
 * Builds the persisted request snapshot without writing to inventory or sending notifications.
 */
function buildSubmittedRequest(
    input: AssetRequestInput,
    submission: RequestSubmission
): AssetWorkflowRequest {
    const { user, employee, approvers, category, assetDetails, requestedFor } = submission;
    const row: AssetWorkflowRequest = {
        id: randomUUID(),
        kind: input.kind,
        branch_id: input.branch_id,
        employee_id: employee?.id || null,
        created_by: user.id,
        created_by_name: employee ? `${employee.last_name} ${employee.first_name}` : user.email || user.id,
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
        status: !approvers ? AssetRequestStatus.PendingApproval :
            approvers.config.approval_mode === 'OR'
                ? AssetRequestStatus.PendingEither
                : AssetRequestStatus.PendingBU,
        ...(approvers && { approval_mode: approvers.config.approval_mode === 'OR' ? 'OR' : 'AND' }),
        revision: randomUUID(),
        created_at: new Date().toISOString(),
        bu_user_id: approvers?.bu.id ?? '',
        bu_name: approvers?.bu.name ?? '',
        finance_user_id: approvers?.finance.id ?? '',
        finance_name: approvers?.finance.name ?? '',
        history: [
            {
                action: 'submitted',
                actor_id: user.id,
                actor_name: user.email || user.id,
                at: new Date().toISOString(),
                remark: input.reason,
            },
        ],
    };
    return row;
}

/**
 * Validates and stores a purchase or repair request together with its approval notifications.
 */
export async function createAssetRequest(input: AssetRequestInput, access: AssetAccess, user: RequestActor) {
    if (!canAccessRecord(access, { branchId: input.branch_id }, { allowOwn: false }))
        throw new ForbiddenError();
    /**
     * Validates submission rules, saves the request snapshot, and notifies its approvers atomically.
     */
    const submitRequestInTransaction = async (tx: Prisma.TransactionClient) => {
        const employee = user.employeeId
            ? await tx.employees.findFirst({
                  where: { id: user.employeeId, deleted_at: null, status: 'active' },
              })
            : null;
        if (user.employeeId && !employee) throw new ForbiddenError('An active employee profile is required');
        const branch = await tx.branches.findFirst({ where: { id: input.branch_id, deleted_at: null, status: 'active' } });
        if (!branch) throw new ValidationError('Select an active business unit');
        const categories = await assetCategoriesFor(tx, input.branch_id);
        let categoryId = input.category_id;
        let assetDetails: Partial<AssetWorkflowRequest> = {};
        const requestedFor = resolveRequestedOrganization(input, access);
        if (input.kind === 'repair') {
            ({ categoryId, assetDetails } = await loadRepairRequestAsset(tx, input, access, categories));
        } else if (input.asset_id)
            throw new ValidationError('Purchase requests cannot reference an existing asset');
        const category = validateRequestCategory(categories, categoryId, input);
        const prepared = await prepareRequestApproval(tx, {
            module: assetApprovalModule(input.kind), employeeId: employee?.id ?? null,
            branchId: input.branch_id, creator: user.id, businessUnit: branch.company_name || branch.name,
        });
        const approvers = prepared ? null : await loadSubmissionApprovers(tx, input.branch_id, user.id);
        const row = buildSubmittedRequest(input, {
            user,
            employee,
            approvers,
            category,
            assetDetails,
            requestedFor,
        });
        if (prepared) {
            const approval = await startRequestApproval(tx, prepared, row.id, {
                title: row.asset_name || row.category_name,
                fields: [
                    { label: 'Business Unit', value: branch.name },
                    { label: 'Quantity', value: String(row.quantity) },
                    { label: 'Estimated Cost', value: `${row.currency} ${row.estimated_cost}` },
                    { label: 'Reason', value: row.reason },
                    ...(row.repair_work ? [{ label: 'Repair Work', value: row.repair_work }] : []),
                ],
                attachments: row.attachments,
            });
            row.approval_instance_id = approval.id;
        }
        await tx.it_asset_requests.create({
            data: {
                id: row.id,
                branch_id: row.branch_id,
                employee_id: row.employee_id,
                value: JSON.stringify(row),
            },
        });
        if (approvers) await notifyRequestCc(tx, assetApprovalModule(input.kind), row.id, row.branch_id, 'Submitted', [user.id]);
        if (approvers) await notifyRequestUsers(
            tx,
            row,
            row.approval_mode === 'OR' ? [approvers.bu.id, approvers.finance.id] : [approvers.bu.id],
            row.approval_mode === 'OR' ? 'BU or Finance approval required' : 'BU approval required',
            `${row.created_by_name} submitted a ${row.kind} request for ${row.quantity} ${row.category_name}.`
        );
        return buildRequestView(row, user, true);
    };

    return prisma.$transaction(submitRequestInTransaction, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 30000,
    });
}

/**
 * Records approver history and notifies the next approver without changing inventory.
 */
async function applyApprovalDecision(
    tx: Tx,
    row: AssetWorkflowRequest,
    updated: AssetWorkflowRequest,
    input: AssetRequestDecisionInput,
    user: RequestActor,
    actor: string,
    at: string
) {
    const role = user.id === row.bu_user_id ? 'bu' : 'finance';
    if (row.approval_mode === 'OR') {
        const otherId = role === 'bu' ? row.finance_user_id : row.bu_user_id;
        if (updated.status !== AssetRequestStatus.Rejected)
            await notifyRequestUsers(
                tx,
                row,
                [otherId],
                updated.status === AssetRequestStatus.Approved
                    ? 'approved by other approver'
                    : 'Your approval is still required',
                `${role === 'bu' ? 'BU' : 'Finance'} ${
                    input.action === AssetRequestAction.Approve ? 'approved' : 'declined'
                } the ${row.kind} request for ${row.category_name}. ${input.remark}`
            );
    }
    updated.history.push({
        action: `${role}_${input.action}`,
        actor_id: user.id,
        actor_name: actor,
        at,
        remark: input.remark,
    });
    if (updated.status === AssetRequestStatus.PendingFinance) {
        await activeAssetApprover(tx, row.finance_user_id, row.branch_id);
        await notifyRequestUsers(
            tx,
            row,
            [row.finance_user_id],
            'Finance approval required',
            `BU approved the ${row.kind} request for ${row.category_name}. Budget: ${row.currency} ${row.estimated_cost}.`
        );
    }
}

/**
 * Receives approved inventory or changes repair state after checking quantity and budget.
 */
async function fulfillAssetRequest(
    tx: Tx,
    row: AssetWorkflowRequest,
    updated: AssetWorkflowRequest,
    input: AssetRequestDecisionInput,
    actor: string
) {
    if (input.action === AssetRequestAction.Receive) {
        if (!input.assets || input.assets.length !== row.quantity)
            throw new ValidationError(`Provide inventory details for all ${row.quantity} units`);
        const total = input.assets.reduce((sum, item) => sum + Number(item.price ?? 0), 0);
        if (total > row.estimated_cost + 0.001)
            throw new ValidationError(
                'Received cost exceeds the approved budget; submit a new request for budget changes'
            );
        const categories = await assetCategoriesFor(tx, row.branch_id);
        const category = categories?.find((item) => item.id === row.category_id);
        if (!category || category.status === 'Inactive')
            throw new ConflictError('The purchase category is no longer active');
        for (const item of input.assets) {
            if (item.price_currency !== row.currency)
                throw new ValidationError('Inventory currency must match the approved request');
            if (item.attachments?.length || (item.photo_url && item.photo_url !== row.asset_details?.photo_url))
                throw new ValidationError('Use the approved purchase photo and add new files through inventory');
        }
        const sites = [...new Set(input.assets.map(item => item.site))];
        const locations = await tx.work_locations.findMany({
            where: { branch_id: row.branch_id, deleted_at: null, name: { in: sites } },
            select: { name: true },
        });
        const validSites = new Set(locations.map(location => location.name));
        if (sites.some(site => !validSites.has(site))) throw new ValidationError('Choose a site in the receiving business unit');
        updated.inventory_ids = await itAssetService.receiveApprovedPurchase(
            tx,
            row.branch_id,
            category.name,
            input.assets,
            actor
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
            input.condition
        );
        if (input.actual_cost !== undefined) updated.actual_cost = input.actual_cost;
    }
}

/**
 * Applies an authorized workflow decision and inventory changes in the same serializable transaction.
 */
export async function applyAssetRequestDecision(
    id: string,
    input: AssetRequestDecisionInput,
    access: AssetAccess,
    user: RequestActor
) {
    /**
     * Applies approval or fulfillment changes and saves request history with revision protection.
     */
    const applyDecisionInTransaction = async (tx: Prisma.TransactionClient) => {
        const record = await tx.it_asset_requests.findUnique({ where: { id } });
        if (!record) throw new NotFoundError('Asset request not found');
        const row = JSON.parse(record.value) as AssetWorkflowRequest;
        if (row.kind && (row.id !== record.id || row.branch_id !== record.branch_id || row.employee_id !== record.employee_id))
            throw new ConflictError('Asset request identity changed');
        const manager =
            access.hasModule &&
            !access.employeeOnly &&
            !access.isChairperson &&
            canAccessRecord(access, { branchId: row.branch_id }, { allowOwn: false }) &&
            (!access.scopedByOrg || (await canAccessWorkflowRequestInOrg(tx, access.orgScope, row)));
        if (!row.kind)
            throw new ValidationError(
                'Legacy stock requests are read-only; create a purchase or repair request'
            );
        const { action } = input;
        const deciding = action === AssetRequestAction.Approve || action === AssetRequestAction.Reject;
        const approval = row.approval_instance_id
            ? await findRequestApproval(tx, assetApprovalModule(row.kind), id)
            : null;
        if (row.approval_instance_id && (!approval || !matchesAssetApproval(row, approval)))
            throw new ConflictError('Approval request changed. Refresh and try again');
        if (deciding && isRequester(row, user))
            throw new ForbiddenError('Self-approval is not allowed');
        if (deciding && approval) {
            if (!approval.participant_user_ids.includes(user.id)) throw new ForbiddenError();
            if (row.status !== AssetRequestStatus.PendingApproval || approval.status !== 'pending')
                throw new ConflictError('Approval is no longer pending');
        } else if (!buildRequestView(row, user, manager).actions.includes(input.action)) {
            throw new ForbiddenError('This action is not permitted at the current approval stage');
        }
        if (row.revision !== input.expected_revision)
            throw new ConflictError('Request changed. Refresh and try again');
        if (deciding && approval) {
            const actor = { userId: user.id, employeeId: user.employeeId ?? null };
            const result = await recordApprovalDecision(tx, approval, actor, action, input.remark);
            const updated = await applyAssetApproval(tx, approval, result, actor, action, input.remark, user.email || user.id);
            const view = buildRequestView(updated, user, manager);
            if (result.status !== 'pending') return view;
            const transitions = assetApprovalTransitions({ ...approval, decisions: result.decisions }, actor);
            return { ...view, transitions, actions: Object.keys(transitions) as AssetRequestAction[] };
        }
        if (access.employeeOnly) throw new ForbiddenError('Employees have view-only asset access');
        if (approval && approval.status !== 'approved')
            throw new ConflictError('The linked approval must be approved before fulfillment');
        const nextStatus = assetRequestTransitions(row)[input.action];
        if (!nextStatus)
            throw new ForbiddenError('This action is not permitted at the current approval stage');
        const updated = { ...row, status: nextStatus, history: [...row.history] };
        const at = new Date().toISOString();
        const actor = user.email || user.id;
        if (deciding) {
            await activeAssetApprover(tx, user.id, row.branch_id);
            if (row.created_by === user.id || row.bu_user_id === row.finance_user_id)
                throw new ForbiddenError('Self-approval is not allowed');
            await applyApprovalDecision(tx, row, updated, input, user, actor, at);
        } else {
            if (input.action !== AssetRequestAction.Cancel) {
                const branch = await tx.branches.findFirst({
                    where: { id: row.branch_id, deleted_at: null, status: 'active' }, select: { id: true },
                });
                if (!branch) throw new ConflictError('The request business unit is no longer active');
            }
            await fulfillAssetRequest(tx, row, updated, input, actor);
            updated.history.push({
                action: input.action,
                actor_id: user.id,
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
        await notifyRequestCc(tx, assetApprovalModule(row.kind), row.id, row.branch_id, updated.status.replace(/_/g, ' '), [user.id, row.created_by]);
        await notifyRequestUsers(
            tx,
            updated,
            [row.created_by],
            updated.status.replace(/_/g, ' '),
            `${row.kind} request for ${row.category_name}: ${input.remark}`
        );
        if (
            [
                AssetRequestStatus.Cancelled,
                AssetRequestStatus.Rejected,
                AssetRequestStatus.Received,
                AssetRequestStatus.Completed,
            ].includes(updated.status)
        )
            await notifyRequestUsers(
                tx,
                updated,
                [row.bu_user_id, row.finance_user_id].filter(
                    (recipientId) => recipientId && recipientId !== user.id && recipientId !== row.created_by
                ),
                updated.status,
                `${row.kind} request for ${row.category_name}: ${input.remark}`
            );
        return buildRequestView(updated, user, manager);
    };

    return prisma.$transaction(applyDecisionInTransaction, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 30000,
    });
}
