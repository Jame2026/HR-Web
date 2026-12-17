import { assertInventoryAccess, assertAssetRecipient, type AssetAccess } from './it-asset-access.js';
import { syncAssetAssignment } from './asset-assignment-records.js';
import { randomUUID } from 'node:crypto';
import { Prisma, type audit_logs, type it_assets } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import {
    ConflictError,
    NotFoundError,
    ValidationError,
} from '../../../../utils/http-error.js';
import { effectiveRecordDate, isRevertedRecord, resolveAssetRecord } from './asset-record-state.js';
import { resolveActorNames } from './asset-actor-names.js';
import { assetCategoriesFor, applyAssetCategoryPolicy } from './asset-category-policy.js';
import { nextAssetTag } from './asset-tagging.js';
import { validateAssetBrand, validateAssetPurpose } from './asset-purpose-policy.js';
import { resolveAssetStatus } from './asset-status-policy.js';

type Tx = Prisma.TransactionClient;
type Input = Record<string, unknown>;
export interface AssetRecordInfo {
    date?: string;
    remark?: string;
    return_note?: string;
    assign_note?: string;
    attachments?: Array<{ name: string; url: string }>;
    expected_assignment_id?: string;
    assign_for?: 'Full Day' | 'Half Day' | 'Hourly';
    to_date_never?: boolean;
    to_date?: string | null;
}

interface AssetUpdateOptions {
    returnOnly?: boolean;
    expectedEmployeeId?: string;
    record?: AssetRecordInfo;
    inventoryOnly?: boolean;
    inventoryAccess?: AssetAccess;
}

export class ItAssetService {
    /**
     * Creates each approved purchase unit inside the caller’s inventory transaction.
     */
    async receiveApprovedPurchase(
        tx: Tx,
        branchId: string,
        category: string,
        assets: Input[],
        actor: string
    ) {
        const ids: string[] = [];
        for (const asset of assets) {
            const created = await this.createInTransaction(
                tx,
                {
                    ...asset,
                    branch_id: branchId,
                    category,
                    employee_id: null,
                    status: 'inventory',
                    quantity: 1,
                },
                actor
            );
            ids.push(created.id);
        }
        return ids;
    }
    /**
     * Moves an unassigned asset into or out of repair within the request transaction.
     */
    async changeRepairState(
        tx: Tx,
        id: string,
        branchId: string,
        starting: boolean,
        actor: string,
        condition?: string
    ) {
        const asset = await tx.it_assets.findFirst({ where: { id, branch_id: branchId, deleted_at: null } });
        if (!asset) throw new NotFoundError('Repair asset not found in this business unit');
        if (asset.employee_id)
            throw new ConflictError('Return the assigned asset before starting or completing repair');
        if (starting ? asset.status !== 'inventory' : asset.status !== 'maintenance')
            throw new ConflictError('Asset status changed. Review the inventory before continuing');
        return this.updateInTransaction(
            tx,
            id,
            { status: starting ? 'maintenance' : 'inventory', ...(condition ? { condition } : {}) },
            actor,
            branchId
        );
    }
    /**
     * Projects a corrected return snapshot while retaining its historical assignment location.
     */
    private async buildReturnedAssetRecord(
        event: audit_logs,
        employeeId: string,
        photosByAsset: Map<string, string | null>,
        includeBusinessUnit: boolean
    ) {
        const resolved = await resolveAssetRecord(prisma, event);
        if (resolved.deleted || resolved.metadata.employee_id !== employeeId) return null;
        const text = (key: string) =>
            typeof resolved.metadata[key] === 'string' ? (resolved.metadata[key] as string) : null;
        let assignedAt = text('assigned_at');
        let assignedBranchName: string | null = null;
        let assignedSite: string | null = null;
        const assignmentId = text('assignment_id');
        if (assignmentId) {
            const source = await prisma.audit_logs.findFirst({
                where: {
                    module: 'it',
                    entity_type: 'it_asset',
                    entity_id: event.entity_id,
                    action: 'Assigned',
                    metadata: { path: ['assignment_id'], equals: assignmentId },
                },
            });
            if (source) {
                const assignment = await resolveAssetRecord(prisma, source);
                if (!assignment.deleted && assignment.metadata.employee_id === employeeId) {
                    assignedAt = effectiveRecordDate(source, assignment.metadata);
                    assignedBranchName =
                        typeof assignment.metadata.asset_branch_name === 'string'
                            ? assignment.metadata.asset_branch_name
                            : null;
                    assignedSite =
                        typeof assignment.metadata.site === 'string' ? assignment.metadata.site : null;
                }
            }
        }
        return {
            id: event.id,
            asset_id: event.entity_id,
            ...(includeBusinessUnit ? { branch_id: event.branch_id } : {}),
            name: text('asset_name') || 'Asset',
            asset_tag: text('asset_tag'),
            category: text('asset_category'),
            type: text('asset_category_type'),
            serial_number: text('serial_number'),
            brand: text('brand'),
            branch_model: text('branch_model'),
            specs: text('specs'),
            photo_url: Object.hasOwn(resolved.metadata, 'photo_url')
                ? text('photo_url')
                : photosByAsset.get(event.entity_id || '') ?? null,
            condition: text('condition'),
            condition_notes: text('condition_notes'),
            site: text('site'),
            status: 'returned',
            return_record: {
                returned_at: effectiveRecordDate(event, resolved.metadata),
                returned_by: event.actor_name,
                assigned_at: assignedAt,
                assigned_branch_name: assignedBranchName,
                assigned_site: assignedSite,
                remark: text('remark'),
                assign_note: text('assign_note'),
                return_note: text('return_note'),
            },
        };
    }

    /**
     * Lists an employee’s historical returns using corrected handover snapshots and actor names.
     */
    async listMyReturns(employeeId?: string, includeBusinessUnit = false) {
        if (!employeeId) return [];
        const events = await prisma.audit_logs.findMany({
            where: {
                module: 'it',
                entity_type: 'it_asset',
                action: 'Returned',
                metadata: { path: ['employee_id'], equals: employeeId },
            },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        });
        const assetIds = [...new Set(events.flatMap((event) => (event.entity_id ? [event.entity_id] : [])))];
        const photos = assetIds.length
            ? await prisma.it_assets.findMany({
                  where: { id: { in: assetIds } },
                  select: { id: true, photo_url: true },
              })
            : [];
        const photosByAsset = new Map(photos.map((asset) => [asset.id, asset.photo_url]));
        const records = await Promise.all(
            events.map((event) =>
                this.buildReturnedAssetRecord(event, employeeId, photosByAsset, includeBusinessUnit)
            )
        );
        const visible = records.filter((record) => record !== null);
        /**
         * Show who received the return by name, not by their login email.
         */
        const actors = await resolveActorNames(
            prisma,
            visible.map((record) => record.return_record.returned_by)
        );
        return visible
            .map((record) => {
                const name = record.return_record.returned_by && actors.get(record.return_record.returned_by);
                return name
                    ? { ...record, return_record: { ...record.return_record, returned_by: name } }
                    : record;
            })
            .sort((a, b) => b.return_record.returned_at.localeCompare(a.return_record.returned_at));
    }
    /**
     * Lists current employee assets and includes a handover only when its open cycle is unambiguous.
     */
    async listMine(employeeId?: string) {
        if (!employeeId) return Promise.resolve([]);
        const assets = await prisma.it_assets.findMany({
            where: { employee_id: employeeId, deleted_at: null },
            select: {
                id: true,
                name: true,
                asset_tag: true,
                type: true,
                category: true,
                serial_number: true,
                condition: true,
                condition_notes: true,
                status: true,
                asset_status_id: true,
                status_definition: true,
                site: true,
                photo_url: true,
                use_for: true,
                brand: true,
                branch_model: true,
                specs: true,
                description: true,
                warranty_from: true,
                warranty_to: true,
                employees: {
                    select: {
                        first_name: true,
                        last_name: true,
                        employee_code: true,
                        department: true,
                        position: true,
                        avatar_url: true,
                    },
                },
                branches: { select: { name: true } },
            },
            orderBy: { name: 'asc' },
        });
        if (!assets.length) return [];
        const events = await prisma.audit_logs.findMany({
            where: {
                module: 'it',
                entity_type: 'it_asset',
                entity_id: { in: assets.map((asset) => asset.id) },
                action: { in: ['Assigned', 'Returned'] },
            },
        });
        const resolved = await Promise.all(
            events.map(async (event) => ({ event, ...(await resolveAssetRecord(prisma, event)) }))
        );
        const actors = await resolveActorNames(
            prisma,
            events.map((event) => event.actor_name)
        );
        return assets.map((asset) => {
            /**
             * Display deletion does not undo a completed handover or reopen an old cycle.
             */
            const history = resolved.filter((record) => record.event.entity_id === asset.id);
            const returned = new Set(
                history
                    .filter((record) => record.event.action === 'Returned' && !isRevertedRecord(record))
                    .map((record) => record.metadata.assignment_id)
            );
            const open = history.filter(
                (record) =>
                    !record.deleted &&
                    record.event.action === 'Assigned' &&
                    record.metadata.employee_id === employeeId &&
                    typeof record.metadata.assignment_id === 'string' &&
                    !returned.has(record.metadata.assignment_id)
            );
            /**
             * Never guess an actor or date when legacy assignment records are ambiguous.
             */
            const current = open.length === 1 ? open[0] : null;
            const metadata = current?.metadata;
            const text = (key: string) =>
                typeof metadata?.[key] === 'string' ? (metadata[key] as string) : null;
            return {
                ...asset,
                assignment: current
                    ? {
                          assigned_by:
                              (current.event.actor_name && actors.get(current.event.actor_name)) ||
                              current.event.actor_name,
                          assigned_at: effectiveRecordDate(current.event, current.metadata),
                          assigned_branch_name: text('asset_branch_name'),
                          assigned_site: text('site'),
                          assign_for: text('assign_for'),
                          to_date: text('to_date'),
                          to_date_never: metadata?.to_date_never === true,
                          remark: text('remark'),
                          assign_note: text('assign_note'),
                      }
                    : null,
            };
        });
    }
    /**
     * Loads one inventory asset and its current personal assignment details.
     */
    async details(id: string, access: AssetAccess) {
        const asset = await prisma.it_assets.findFirst({
            where: { id, deleted_at: null },
            include: {
                status_definition: true,
                employees: {
                    select: {
                        reports_to: true,
                        head_of_department_id: true,
                        first_name: true,
                        last_name: true,
                        employee_code: true,
                        department: true,
                        division: true,
                        position: true,
                        avatar_url: true,
                    },
                },
                branches: { select: { name: true } },
            },
        });
        if (!asset) throw new NotFoundError('IT asset not found');
        assertInventoryAccess(access, asset);
        const personal = asset.employee_id ? await this.listMine(asset.employee_id) : [];
        let employees = null;
        if (asset.employees) {
            const { reports_to, head_of_department_id, ...profile } = asset.employees;
            employees = profile;
        }
        return { ...asset, employees, assignment: personal.find((row) => row.id === asset.id)?.assignment ?? null };
    }
    /**
     * Loads the employee organization fields used by management permission checks.
     */
    async getEmployeeScope(employeeId: string) {
        const employee = await prisma.employees.findFirst({
            where: { id: employeeId, deleted_at: null },
            select: {
                id: true,
                branch_id: true,
                department: true,
                division: true,
                reports_to: true,
                head_of_department_id: true,
            },
        });
        if (!employee) throw new NotFoundError('Employee not found');
        return employee;
    }
    /**
     * Loads the current asset custody and organization fields used by permission checks.
     */
    async getScope(id: string, includeFiles = false) {
        const asset = await prisma.it_assets.findFirst({
            where: { id, deleted_at: null },
            select: {
                id: true,
                photo_url: includeFiles,
                attachments: includeFiles,
                branch_id: true,
                employee_id: true,
                employees: {
                    select: {
                        id: true,
                        branch_id: true,
                        department: true,
                        division: true,
                        reports_to: true,
                        head_of_department_id: true,
                    },
                },
            },
        });
        if (!asset) throw new NotFoundError('IT asset not found');
        return {
            id: asset.id,
            photo_url: asset.photo_url,
            attachments: asset.attachments,
            branchId: asset.branch_id,
            employeeId: asset.employee_id,
            employee_id: asset.employee_id,
            employees: asset.employees ?? null,
        };
    }
    /**
     * Converts API calendar dates into database date values before an inventory write.
     */
    private normalizeAssetDates(data: Input) {
        return {
            ...data,
            ...(typeof data.purchase_date === 'string'
                ? { purchase_date: new Date(`${data.purchase_date}T00:00:00.000Z`) }
                : {}),
            ...(typeof data.warranty_from === 'string'
                ? { warranty_from: new Date(`${data.warranty_from}T00:00:00.000Z`) }
                : {}),
            ...(typeof data.warranty_to === 'string'
                ? { warranty_to: new Date(`${data.warranty_to}T00:00:00.000Z`) }
                : {}),
        };
    }
    /**
     * Rejects a warranty end date that precedes its start date.
     */
    private validateWarranty(data: Input) {
        const day = (value: unknown) =>
            value instanceof Date
                ? value.toISOString().slice(0, 10)
                : typeof value === 'string'
                ? value
                : null;
        const from = day(data.warranty_from),
            to = day(data.warranty_to);
        if (from && to && to < from)
            throw new ValidationError('Warranty To must be on or after Warranty From');
    }
    /**
     * Assets may be assigned across business units; callers check access to both the asset's and the employee's unit.
     */
    /**
     * Loads an employee and enforces active employment when creating a new assignment.
     */
    private async loadEmployee(tx: Tx, id: string, forAssignment = true) {
        const employee = await tx.employees.findFirst({ where: { id, deleted_at: null } });
        if (!employee) throw new NotFoundError('Employee not found');
        if (forAssignment && employee.status !== 'active')
            throw new ValidationError('Only active employees can receive assets');
        return employee;
    }
    /**
     * Finds one open handover and rejects ambiguous or mismatched custody records.
     */
    private async loadCurrentAssignment(tx: Tx, assetId: string, employeeId: string | null) {
        if (!employeeId) return null;
        const open = await tx.it_asset_assignments.findMany({
            where: { asset_id: assetId, assignment_deleted: false, returned_at: null },
            include: { assignment_event: true },
            take: 2,
        });
        if (open.length > 1)
            throw new ConflictError('Assignment history is ambiguous. Review this asset before returning it');
        const cycle = open[0];
        /**
         * A legacy holding may have no recorded assignment date.
         */
        if (!cycle) return null;
        if (cycle.employee_id !== employeeId)
            throw new ConflictError('Asset holder does not match its open assignment. Review its history');
        if (!cycle.assignment_event)
            throw new ConflictError('The open assignment has no source record. Review its history');
        const source = cycle.assignment_event;
        const resolved = await resolveAssetRecord(tx, source);
        return {
            ...source,
            metadata: {
                ...resolved.metadata,
                assignment_id: cycle.id,
                employee_id: cycle.employee_id,
                assigned_at: cycle.assigned_at?.toISOString() ?? null,
                effective_date: cycle.assigned_at?.toISOString().slice(0, 10) ?? null,
            } as Prisma.JsonObject,
        };
    }
    /**
     * Builds only assignment or return fields for an audit snapshot, preserving explicit clears.
     */
    private buildHandoverMetadata(
        action: string,
        record: AssetRecordInfo,
        previous: Record<string, unknown> | null,
        sameAssignment: boolean,
        assignedDate: string | null
    ): Record<string, unknown> {
        if (action !== 'Assigned' && action !== 'Returned') return {};
        const attachments = record.attachments !== undefined ? { attachments: record.attachments } : {};
        if (action === 'Assigned') {
            const metadata: Record<string, unknown> = {
                assign_note: record.assign_note ?? null,
                ...attachments,
                assignment_id: randomUUID(),
                assigned_at: record.date ? `${record.date}T00:00:00.000Z` : new Date().toISOString(),
            };
            if (record.assign_for) {
                metadata.assign_for = record.assign_for;
                metadata.to_date_never = record.to_date_never;
                metadata.to_date = record.to_date ?? null;
            }
            return metadata;
        }
        let assignedAt = sameAssignment ? previous?.assigned_at ?? null : null;
        if (
            sameAssignment &&
            assignedDate &&
            assignedDate !== String(previous?.assigned_at ?? '').slice(0, 10)
        )
            assignedAt = `${assignedDate}T00:00:00.000Z`;
        return {
            return_note: record.return_note ?? null,
            ...attachments,
            assign_for: previous?.assign_for ?? null,
            to_date_never: previous?.to_date_never ?? null,
            to_date: previous?.to_date ?? null,
            assignment_id: sameAssignment ? previous?.assignment_id ?? randomUUID() : randomUUID(),
            assigned_at: assignedAt,
        };
    }

    /**
     * Saves the asset and employee snapshot, then synchronizes the handover in the same transaction.
     */
    private async appendAssetEvent(
        tx: Tx,
        asset: it_assets,
        action: string,
        actor: string,
        employeeId = asset.employee_id,
        record: AssetRecordInfo = {}
    ) {
        const employee = employeeId ? await tx.employees.findFirst({ where: { id: employeeId } }) : null;
        const latest =
            action === 'Returned' ? await this.loadCurrentAssignment(tx, asset.id, employeeId) : null;
        const previous = latest?.metadata as Record<string, unknown> | null;
        const sameAssignment = previous?.employee_id === employeeId;
        const assignedDate =
            latest && sameAssignment
                ? effectiveRecordDate(latest, (await resolveAssetRecord(tx, latest)).metadata)
                : null;
        const effectiveDate = record.date ?? new Date().toISOString().slice(0, 10);
        if (action === 'Returned' && assignedDate && effectiveDate < assignedDate) {
            throw new ValidationError('Return date cannot be before the assignment date');
        }
        const categories = await assetCategoriesFor(tx, asset.branch_id);
        const categoryType = categories?.find((category) => category.name === asset.category)?.subType;
        const branch = asset.branch_id
            ? await tx.branches.findUnique({ where: { id: asset.branch_id }, select: { name: true } })
            : null;
        const employeeBranch = employee?.branch_id
            ? employee.branch_id === asset.branch_id
                ? branch
                : await tx.branches.findUnique({ where: { id: employee.branch_id }, select: { name: true } })
            : null;
        const event = await tx.audit_logs.create({
            data: {
                module: 'it',
                entity_type: 'it_asset',
                entity_id: asset.id,
                action,
                actor_name: actor,
                branch_id: asset.branch_id,
                description: `${action}: ${asset.name} (${asset.asset_tag || 'No tag'})`,
                metadata: {
                    asset_name: asset.name,
                    asset_tag: asset.asset_tag,
                    asset_branch_name: branch?.name ?? null,
                    asset_type: asset.type,
                    asset_status: asset.status,
                    asset_status_id: asset.asset_status_id,
                    use_for: asset.use_for,
                    accessory: asset.description,
                    photo_url: asset.photo_url,
                    employee_id: employeeId,
                    /**
                     * Display name first, as the Leave form shows it.
                     */
                    employee_name: employee
                        ? employee.display_name?.replace(/\s+/g, ' ').trim() ||
                          `${employee.last_name} ${employee.first_name}`
                        : null,
                    department: employee?.department ?? null,
                    condition: asset.condition,
                    condition_notes: asset.condition_notes,
                    employee_code: employee?.employee_code ?? null,
                    employee_branch_name: employeeBranch?.name ?? null,
                    position: employee?.position ?? null,
                    employment_type: employee?.employment_type ?? null,
                    contract_type: employee?.contract_type ?? null,
                    join_date: employee?.join_date?.toISOString() ?? null,
                    avatar_url: employee?.avatar_url ?? null,
                    site: asset.site,
                    asset_category: asset.category,
                    remark: record.remark ?? asset.description ?? null,
                    serial_number: asset.serial_number,
                    brand: asset.brand,
                    branch_model: asset.branch_model,
                    specs: asset.specs,
                    asset_category_type: categoryType ?? null,
                    effective_date: effectiveDate,
                    ...this.buildHandoverMetadata(action, record, previous, sameAssignment, assignedDate),
                } as Prisma.InputJsonObject,
            },
        });
        await syncAssetAssignment(tx, event);
        return event;
    }
    /**
     * Updates inventory only if its custody, lifecycle state and business unit still match.
     */
    private async updateAssetState(tx: Tx, existing: it_assets, data: Input) {
        data = await resolveAssetStatus(tx, data, existing);
        /**
         * Compare the lifecycle state read above so concurrent assignments cannot overwrite each other.
         */
        const result = await tx.it_assets.updateMany({
            where: {
                id: existing.id,
                deleted_at: null,
                employee_id: existing.employee_id,
                status: existing.status,
                asset_status_id: existing.asset_status_id,
                branch_id: existing.branch_id,
            },
            data: this.normalizeAssetDates(data) as Prisma.it_assetsUncheckedUpdateManyInput,
        });
        if (result.count !== 1) throw new ConflictError('Asset changed. Refresh and try again');
        return tx.it_assets.findUniqueOrThrow({ where: { id: existing.id } });
    }
    /**
     * Assigns uniquely matched inventory tags within the employee business unit in one transaction.
     */
    async assignByTags(
        employeeId: string,
        tags: string[],
        actor: string,
        access: AssetAccess
    ) {
        const uniqueTags = [...new Set(tags)];
        /**
         * Assigns all matching tags after verifying inventory eligibility.
         */
        const assignTagsInTransaction = async (tx: Prisma.TransactionClient) => {
            const employee = await this.loadEmployee(tx, employeeId);
            assertAssetRecipient(access, employee);
            const assets = await tx.it_assets.findMany({
                where: {
                    asset_tag: { in: uniqueTags },
                    deleted_at: null,
                    ...(access.global && employee.branch_id
                        ? { OR: [{ branch_id: employee.branch_id }, { branch_id: null }] }
                        : { branch_id: employee.branch_id }),
                },
            });
            if (
                assets.length !== uniqueTags.length ||
                uniqueTags.some((tag) => assets.filter((asset) => asset.asset_tag === tag).length !== 1)
            ) {
                throw new ConflictError(
                    'Some asset tags are missing, ambiguous, or outside the employee branch'
                );
            }
            for (const asset of assets) {
                assertInventoryAccess(access, asset);
                if (asset.employee_id || asset.status !== 'inventory')
                    throw new ConflictError('Only unassigned inventory assets can be assigned');
                const updated = await this.updateAssetState(tx, asset, {
                    employee_id: employeeId,
                    status: 'active',
                    branch_id: employee.branch_id,
                });
                await this.appendAssetEvent(tx, updated, 'Assigned', actor);
            }
            return { count: assets.length };
        };

        return prisma.$transaction(assignTagsInTransaction);
    }
    private async checkInventoryBranch(tx: Tx, branchId: string) {
        const branch = await tx.branches.findFirst({
            where: { id: branchId, deleted_at: null, status: 'active' },
            select: { id: true },
        });
        if (!branch) throw new ValidationError('Select an active business unit');
    }

    async create(data: Input, actor: string, access: AssetAccess) {
        /**
         * Creates the requested inventory units and their audit snapshots atomically.
         */
        const createInventoryInTransaction = async (tx: Prisma.TransactionClient) => {
            if (data.employee_id) {
                const employee = await this.loadEmployee(tx, data.employee_id as string);
                assertAssetRecipient(access, employee);
                data = { ...data, branch_id: data.branch_id ?? employee.branch_id };
            }
            if (data.branch_id) await this.checkInventoryBranch(tx, data.branch_id as string);
            const quantity = Number(data.quantity ?? 1);
            if (quantity > 1 && data.asset_tag)
                throw new ValidationError(
                    'Leave Asset Tag ID blank for bulk creation; each unit receives its own tag'
                );
            const policy = await applyAssetCategoryPolicy(tx, data);
            const rows = [];
            for (let index = 0; index < policy.quantity; index++)
                rows.push(await this.createInTransaction(tx, { ...data, quantity: 1 }, actor));
            return { ...rows[0], created_count: rows.length };
        };

        return prisma.$transaction(createInventoryInTransaction, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            timeout: 30000,
        });
    }
    /**
     * Imports inventory units atomically after checking the business unit and duplicate identifiers.
     */
    async importAssets(branchId: string, assets: Input[], actor: string) {
        /**
         * Validates and creates all imported units within the same transaction.
         */
        const importInventoryInTransaction = async (tx: Prisma.TransactionClient) => {
            await this.checkInventoryBranch(tx, branchId);
            const tags = assets
                .map((asset) => (typeof asset.asset_tag === 'string' ? asset.asset_tag.trim() : ''))
                .filter(Boolean);
            const existing = tags.length
                ? await tx.it_assets.findFirst({
                      where: {
                          deleted_at: null,
                          branch_id: branchId,
                          OR: tags.map((tag) => ({
                              asset_tag: { equals: tag, mode: 'insensitive' as const },
                          })),
                      },
                  })
                : null;
            if (existing)
                throw new ConflictError(
                    `Asset tag "${existing.asset_tag}" already exists in this business unit`
                );
            const results = [];
            for (const asset of assets) {
                const data = { ...asset, branch_id: branchId, employee_id: null };
                const policy = await applyAssetCategoryPolicy(tx, data);
                if (policy.quantity > 1 && asset.asset_tag)
                    throw new ValidationError('Leave tags blank for bulk import rows');
                if (results.length + policy.quantity > 100)
                    throw new ValidationError('Import up to 100 physical units at a time');
                for (let index = 0; index < policy.quantity; index++)
                    results.push(await this.createInTransaction(tx, { ...data, quantity: 1 }, actor));
            }
            return { count: results.length };
        };

        return prisma.$transaction(importInventoryInTransaction, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            timeout: 30000,
        });
    }
    /**
     * Applies inventory policies, allocates a tag, and records creation within an existing transaction.
     */
    private async createInTransaction(tx: Tx, data: Input, actor: string) {
        const policy = await applyAssetCategoryPolicy(tx, data);
        data = { ...policy.data };
        delete data.quantity;
        await validateAssetPurpose(tx, data);
        this.validateWarranty(data);
        const employeeId = data.employee_id as string | null | undefined;
        const employee = employeeId ? await this.loadEmployee(tx, employeeId) : null;
        const status = data.status ?? (employeeId ? 'active' : 'inventory');
        data = await resolveAssetStatus(tx, { ...data, status });
        if ((employeeId && status !== 'active') || (!employeeId && status === 'active'))
            throw new ValidationError('Active assets must have an assigned employee');
        const branchId = (data.branch_id ?? employee?.branch_id ?? null) as string | null;
        await validateAssetBrand(tx, { ...data, branch_id: branchId });
        const tag = policy.tagging
            ? (data.asset_tag as string | undefined)?.trim() ||
              (branchId
                  ? await nextAssetTag(tx, branchId, String(data.category || ''), true)
                  : `AST-${randomUUID()}`)
            : null;
        const asset = await tx.it_assets.create({
            data: this.normalizeAssetDates({
                ...data,
                employee_id: employeeId ?? null,
                status,
                asset_tag: tag,
                branch_id: branchId,
            }) as Prisma.it_assetsUncheckedCreateInput,
        });
        await this.appendAssetEvent(tx, asset, 'Created', actor);
        if (employeeId) await this.appendAssetEvent(tx, asset, 'Assigned', actor);
        return asset;
    }
    /**
     * Updates an inventory record in a serializable transaction using its expected business unit.
     */
    async update(id: string, data: Input, actor: string, expectedBranchId: string | null, access: AssetAccess) {
        /**
         * Applies the inventory update and its audit event within the same transaction.
         */
        const updateInventoryInTransaction = (tx: Prisma.TransactionClient) =>
            this.updateInTransaction(tx, id, data, actor, expectedBranchId, { inventoryAccess: access });

        return prisma.$transaction(updateInventoryInTransaction, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
    }
    /**
     * Validates editable inventory fields and applies category rules before changing asset state.
     */
    private async prepareAssetUpdate(tx: Tx, existing: it_assets, input: Input) {
        let data = { ...input };
        await validateAssetPurpose(tx, data, existing);
        await validateAssetBrand(tx, data, existing);
        this.validateWarranty({ ...existing, ...data });
        if (Object.hasOwn(data, 'quantity') && data.quantity !== 1)
            throw new ValidationError('Add new units through Create Asset Inventory');
        /**
         * Lifecycle-only actions must continue to work for legacy assets after policy changes.
         */
        if (
            [
                'category',
                'type',
                'branch_id',
                'serial_number',
                'asset_tag',
                'warranty_years',
                'warranty_from',
                'warranty_to',
            ].some((key) => Object.hasOwn(data, key))
        ) {
            data = (await applyAssetCategoryPolicy(tx, data, existing)).data;
        }
        delete data.quantity;
        return data;
    }

    /**
     * Validates inventory and handover state, applies the update, and appends its lifecycle event.
     */
    private async updateInTransaction(
        tx: Tx,
        id: string,
        data: Input,
        actor: string,
        expectedBranchId: string | null,
        options: AssetUpdateOptions = {}
    ) {
        const { returnOnly = false, expectedEmployeeId, record = {}, inventoryOnly = false } = options;
        const existing = await tx.it_assets.findFirst({ where: { id, deleted_at: null } });
        if (!existing) throw new NotFoundError('IT asset not found');
        if (existing.branch_id !== expectedBranchId)
            throw new ConflictError('Asset branch changed. Refresh and try again');
        // A former employee can still have an open handover that needs to be returned.
        const holder = options.inventoryAccess && existing.employee_id
            ? await tx.employees.findFirst({
                where: { id: existing.employee_id, ...(returnOnly ? {} : { deleted_at: null }) },
                select: { id: true, branch_id: true, department: true, division: true, reports_to: true, head_of_department_id: true },
            })
            : null;
        if (options.inventoryAccess) {
            if (existing.employee_id && !holder) throw new NotFoundError('Asset holder not found');
            assertInventoryAccess(options.inventoryAccess, { ...existing, employees: holder });
            if (holder) assertAssetRecipient(options.inventoryAccess, holder);
            if (data.branch_id && data.branch_id !== existing.branch_id) {
                await this.checkInventoryBranch(tx, data.branch_id as string);
            }
        }
        data = await this.prepareAssetUpdate(tx, existing, data);
        if (inventoryOnly && (existing.employee_id || existing.status !== 'inventory'))
            throw new ConflictError('Only unassigned inventory assets can be assigned');
        if (returnOnly && (!existing.employee_id || existing.employee_id !== expectedEmployeeId))
            throw new ConflictError('Asset assignment changed. Refresh before returning it');
        if (returnOnly && record.expected_assignment_id) {
            const latest = await this.loadCurrentAssignment(tx, id, existing.employee_id);
            if (
                (latest?.metadata as Record<string, unknown> | null)?.assignment_id !==
                record.expected_assignment_id
            )
                throw new ConflictError('Asset assignment changed. Refresh before returning it');
        }
        const employeeId = (Object.hasOwn(data, 'employee_id') ? data.employee_id : existing.employee_id) as
            | string
            | null;
        const assigning = Boolean(employeeId && employeeId !== existing.employee_id);
        const returning = Boolean(existing.employee_id && !employeeId);
        if (returning && !returnOnly)
            throw new ValidationError('Use the return action to return an assigned asset');
        if (assigning && (existing.employee_id || existing.status !== 'inventory'))
            throw new ConflictError('Return the asset to inventory before assigning it');
        if (existing.employee_id && Object.hasOwn(data, 'branch_id') && data.branch_id !== existing.branch_id)
            throw new ConflictError('Return the asset before transferring it to another branch');
        let branchId = (Object.hasOwn(data, 'branch_id') ? data.branch_id : existing.branch_id) as
            | string
            | null;
        if (employeeId) {
            const employee = holder ?? await this.loadEmployee(tx, employeeId, assigning);
            if (options.inventoryAccess && assigning) assertAssetRecipient(options.inventoryAccess, employee);
            branchId ??= employee.branch_id;
        }
        const status = data.status ?? (assigning ? 'active' : returning ? 'inventory' : existing.status);
        if ((employeeId && status !== 'active') || (!employeeId && status === 'active'))
            throw new ValidationError(
                'Return assigned assets before changing their status; active assets require an employee'
            );
        const updated = await this.updateAssetState(tx, existing, {
            ...data,
            employee_id: employeeId,
            branch_id: branchId,
            status,
        });
        const action = this.getUpdateAction(existing, employeeId, status);
        const eventEmployeeId = returning ? existing.employee_id : updated.employee_id;
        await this.appendAssetEvent(tx, updated, action, actor, eventEmployeeId, record);
        return updated;
    }
    /**
     * Selects the audit action from the verified custody and lifecycle changes.
     */
    private getUpdateAction(existing: it_assets, employeeId: string | null, status: unknown) {
        if (existing.employee_id && !employeeId) return 'Returned';
        if (employeeId && employeeId !== existing.employee_id) return 'Assigned';
        if (status === existing.status) return 'Updated';
        if (status === 'maintenance') return 'Maintenance';
        return 'Status Change';
    }

    /**
     * Assigns all selected assets atomically using the business-unit scopes checked by the controller.
     */
    async assignBatch(
        employeeId: string,
        assignments: Array<AssetRecordInfo & { asset_id: string }>,
        actor: string,
        scopes: Map<string, string | null>,
        access: AssetAccess
    ) {
        /**
         * Validates and saves the entire assignment batch within one transaction.
         */
        const assignBatchInTransaction = async (tx: Prisma.TransactionClient) => {
            const results = [];
            for (const { asset_id, ...record } of assignments) {
                results.push(
                    await this.updateInTransaction(
                        tx,
                        asset_id,
                        { employee_id: employeeId, status: 'active' },
                        actor,
                        scopes.get(asset_id)!,
                        { record, inventoryOnly: true, inventoryAccess: access }
                    )
                );
            }
            return results;
        };

        return prisma.$transaction(assignBatchInTransaction, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
    }
    /**
     * Returns all selected assets atomically and rejects stale assignment-cycle identifiers.
     */
    async returnBatch(
        employeeId: string,
        assets: Array<{ asset_id: string; expected_assignment_id: string | null; return_note?: string }>,
        record: AssetRecordInfo,
        actor: string,
        scopes: Map<string, string | null>,
        access: AssetAccess
    ) {
        /**
         * Validates cycle identities and records the entire return batch atomically.
         */
        const returnBatchInTransaction = async (tx: Prisma.TransactionClient) => {
            const results = [];
            for (const { asset_id, expected_assignment_id, return_note } of assets) {
                if (
                    expected_assignment_id === null &&
                    (await this.loadCurrentAssignment(tx, asset_id, employeeId))
                )
                    throw new ConflictError('Asset assignment changed. Refresh before returning it');
                results.push(
                    await this.updateInTransaction(
                        tx,
                        asset_id,
                        { employee_id: null, status: 'inventory' },
                        actor,
                        scopes.get(asset_id)!,
                        {
                            returnOnly: true,
                            inventoryAccess: access,
                            expectedEmployeeId: employeeId,
                            record: {
                                ...record,
                                return_note,
                                expected_assignment_id: expected_assignment_id ?? undefined,
                            },
                        }
                    )
                );
            }
            return results;
        };

        return prisma.$transaction(returnBatchInTransaction, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
    }
    /**
     * Replaces an assignment/return record with a new one for a different employee or asset.
     * The old record is marked reverted (kept for audit), the asset state it caused is undone,
     * then the new assignment/return runs through the normal lifecycle checks.
     */
    async reviseRecordInTransaction(
        tx: Tx,
        source: audit_logs,
        revision: string,
        values: AssetRecordInfo & { employee_id: string; asset_id: string; date: string; remark: string },
        actor: string,
        targetBranchId: string | null
    ) {
        const meta = (await resolveAssetRecord(tx, source)).metadata;
        const employeeId = typeof meta.employee_id === 'string' ? meta.employee_id : null;
        const assignmentId = typeof meta.assignment_id === 'string' ? meta.assignment_id : null;
        if (!employeeId || !assignmentId)
            throw new ConflictError(
                'This older record cannot change employee or asset. Delete it and create a new one'
            );
        const asset = source.entity_id
            ? await tx.it_assets.findFirst({ where: { id: source.entity_id, deleted_at: null } })
            : null;
        if (!asset) throw new ConflictError('The original asset no longer exists');
        const later = await tx.audit_logs.findMany({
            where: {
                module: 'it',
                entity_type: 'it_asset',
                entity_id: asset.id,
                action: { in: ['Assigned', 'Returned'] },
                created_at: { gt: source.created_at },
            },
        });
        for (const event of later)
            if (!(await resolveAssetRecord(tx, event)).deleted)
                throw new ConflictError(
                    'This asset has newer assignment records. Edit the latest record instead'
                );
        if (source.action === 'Returned') {
            if (asset.employee_id || asset.status !== 'inventory')
                throw new ConflictError(
                    'This asset was assigned again after this return. Edit the latest record instead'
                );
            await this.revertRecord(tx, source, revision, actor);
            await this.updateAssetState(tx, asset, { employee_id: employeeId, status: 'active' });
            const target = await tx.it_assets.findFirst({ where: { id: values.asset_id, deleted_at: null } });
            if (!target || target.employee_id !== values.employee_id)
                throw new ValidationError('The selected asset is not assigned to the selected employee');
            const open = await this.loadCurrentAssignment(tx, target.id, values.employee_id);
            return this.updateInTransaction(
                tx,
                target.id,
                { employee_id: null, status: 'inventory' },
                actor,
                targetBranchId,
                {
                    returnOnly: true,
                    expectedEmployeeId: values.employee_id,
                    record: {
                        date: values.date,
                        remark: values.remark,
                        return_note: values.return_note,
                        attachments: values.attachments,
                        expected_assignment_id:
                            typeof (open?.metadata as Record<string, unknown> | null)?.assignment_id ===
                            'string'
                                ? ((open!.metadata as Record<string, unknown>).assignment_id as string)
                                : undefined,
                    },
                }
            );
        }
        const open = await this.loadCurrentAssignment(tx, asset.id, employeeId);
        if (
            asset.employee_id !== employeeId ||
            asset.status !== 'active' ||
            (open?.metadata as Record<string, unknown> | null)?.assignment_id !== assignmentId
        )
            throw new ConflictError(
                'Only an active assignment can change employee or asset. Edit its return record instead'
            );
        await this.revertRecord(tx, source, revision, actor);
        await this.updateAssetState(tx, asset, { employee_id: null, status: 'inventory' });
        const target = await tx.it_assets.findFirst({ where: { id: values.asset_id, deleted_at: null } });
        if (!target || target.employee_id || target.status !== 'inventory')
            throw new ValidationError('The selected asset is not available for assignment');
        return this.updateInTransaction(
            tx,
            target.id,
            { employee_id: values.employee_id, status: 'active' },
            actor,
            targetBranchId,
            {
                record: {
                    date: values.date,
                    remark: values.remark,
                    assign_for: values.assign_for,
                    assign_note: values.assign_note,
                    attachments: values.attachments,
                    to_date_never: values.to_date_never,
                    to_date: values.to_date ?? null,
                },
                inventoryOnly: true,
            }
        );
    }
    /**
     * Releases custody only for the current assignment before marking its record reverted.
     */
    async forceDeleteAssignmentInTransaction(tx: Tx, source: audit_logs, revision: string, actor: string) {
        if (source.action !== 'Assigned' || !source.entity_id)
            throw new ValidationError('Only a current assignment can be force deleted');
        const asset = await tx.it_assets.findFirst({ where: { id: source.entity_id, deleted_at: null } });
        const meta = source.metadata as Record<string, unknown> | null;
        if (
            !asset ||
            asset.status !== 'active' ||
            !asset.employee_id ||
            asset.employee_id !== meta?.employee_id
        )
            throw new ConflictError('This assignment is no longer current. Refresh and try again');
        const current = await this.loadCurrentAssignment(tx, asset.id, asset.employee_id);
        if (current?.id !== source.id)
            throw new ConflictError('This assignment is no longer current. Refresh and try again');
        await this.updateAssetState(tx, asset, { employee_id: null, status: 'inventory' });
        return this.revertRecord(tx, source, revision, actor, true);
    }
    /**
     * Appends reversal evidence and synchronizes the assignment without deleting original history.
     */
    private async revertRecord(tx: Tx, source: audit_logs, revision: string, actor: string, force = false) {
        const meta = (source.metadata ?? {}) as Record<string, unknown>;
        const event = await tx.audit_logs.create({
            data: {
                module: 'it',
                entity_type: 'it_asset_record',
                entity_id: source.id,
                branch_id: source.branch_id,
                action: 'Record Deleted',
                actor_name: actor,
                description: `${source.action} record ${force ? 'force deleted' : 'replaced by an edit'}: ${
                    meta.asset_name || source.entity_id
                }`,
                metadata: {
                    record_id: source.id,
                    previous_revision: revision,
                    record_action: source.action,
                    asset_name: meta.asset_name ?? null,
                    asset_tag: meta.asset_tag ?? null,
                    reverted: true,
                    ...(force ? { force_deleted: true } : {}),
                } as Prisma.InputJsonObject,
            },
        });
        await syncAssetAssignment(tx, source);
        return event;
    }
    /**
     * Moves an unassigned asset to the recycle bin only if its business unit still matches.
     */
    async remove(id: string, actor: string, expectedBranchId: string | null) {
        /**
         * Rejects assigned or moved inventory before recording its recycle-bin change.
         */
        const deleteInventoryInTransaction = async (tx: Prisma.TransactionClient) => {
            const existing = await tx.it_assets.findFirst({ where: { id, deleted_at: null } });
            if (!existing) throw new NotFoundError('IT asset not found');
            if (existing.branch_id !== expectedBranchId)
                throw new ConflictError('Asset branch changed. Refresh and try again');
            if (existing.employee_id) throw new ConflictError('Return the assigned asset before deleting it');
            const updated = await this.updateAssetState(tx, existing, {
                deleted_at: new Date(),
                deleted_by: actor,
            });
            await this.appendAssetEvent(tx, updated, 'Deleted', actor);
            return updated;
        };

        return prisma.$transaction(deleteInventoryInTransaction);
    }
}
export const itAssetService = new ItAssetService();
