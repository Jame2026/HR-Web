import { applyTransferLocation } from './asset-transfer-location.js';
import { syncAssetAssignment } from './asset-assignment-records.js';
import { randomUUID } from 'node:crypto';
import { Prisma, type audit_logs, type it_assets } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { effectiveRecordDate, isRevertedRecord, resolveAssetRecord } from './asset-record-state.js';
import { resolveActorNames } from './asset-actor-names.js';
import { assetCategoriesFor, applyAssetCategoryPolicy } from './asset-category-policy.js';
import { nextAssetTag } from './asset-tagging.js';
import { validateAssetBrand, validateAssetPurpose } from './asset-purpose-policy.js';
import { type AssetOrgScope, canAccessAssetInOrg } from './asset-org-scope.js';
import { DEFAULT_ASSET_STATUS_TYPES, readSharedAssetSetting, SHARED_ASSET_SETTING_KEYS } from './shared-asset-settings.js';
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

export class ItAssetService {
    async receiveApprovedPurchase(
        tx: Tx,
        branchId: string,
        category: string,
        assets: Input[],
        actor: string,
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
                actor,
            );
            ids.push(created.id);
        }
        return ids;
    }
    async changeRepairState(
        tx: Tx,
        id: string,
        branchId: string,
        starting: boolean,
        actor: string,
        condition?: string,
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
            branchId,
        );
    }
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
        const assetIds = [...new Set(events.flatMap(event => event.entity_id ? [event.entity_id] : []))];
        const photos = assetIds.length ? await prisma.it_assets.findMany({
            where: { id: { in: assetIds } },
            select: { id: true, photo_url: true },
        }) : [];
        const photosByAsset = new Map(photos.map(asset => [asset.id, asset.photo_url]));
        const records = await Promise.all(
            events.map(async (event) => {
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
                            assignedBranchName = typeof assignment.metadata.asset_branch_name === 'string' ? assignment.metadata.asset_branch_name : null;
                            assignedSite = typeof assignment.metadata.site === 'string' ? assignment.metadata.site : null;
                        }
                    }
                }
                // Return the historical snapshot, even if the asset is reassigned or deleted later.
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
            }),
        );
        const visible = records.filter((record) => record !== null);
        // Show who received the return by name, not by their login email.
        const actors = await resolveActorNames(prisma, visible.map((record) => record.return_record.returned_by));
        return visible
            .map((record) => {
                const name = record.return_record.returned_by && actors.get(record.return_record.returned_by);
                return name ? { ...record, return_record: { ...record.return_record, returned_by: name } } : record;
            })
            .sort((a, b) => b.return_record.returned_at.localeCompare(a.return_record.returned_at));
    }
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
            events.map(async (event) => ({ event, ...(await resolveAssetRecord(prisma, event)) })),
        );
        const actors = await resolveActorNames(prisma, events.map((event) => event.actor_name));
        return assets.map((asset) => {
            // Display deletion does not undo a completed handover or reopen an old cycle.
            const history = resolved.filter((record) => record.event.entity_id === asset.id);
            const returned = new Set(
                history
                    .filter((record) => record.event.action === 'Returned' && !isRevertedRecord(record))
                    .map((record) => record.metadata.assignment_id),
            );
            const open = history.filter(
                (record) =>
                    !record.deleted &&
                    record.event.action === 'Assigned' &&
                    record.metadata.employee_id === employeeId &&
                    typeof record.metadata.assignment_id === 'string' &&
                    !returned.has(record.metadata.assignment_id),
            );
            // Never guess an actor or date when legacy assignment records are ambiguous.
            const current = open.length === 1 ? open[0] : null;
            const metadata = current?.metadata;
            const text = (key: string) => (typeof metadata?.[key] === 'string' ? (metadata[key] as string) : null);
            return {
                ...asset,
                assignment: current
                    ? {
                          assigned_by: (current.event.actor_name && actors.get(current.event.actor_name)) || current.event.actor_name,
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
    async details(id: string) {
        const asset = await prisma.it_assets.findFirst({
            where: { id, deleted_at: null },
            include: {
                status_definition: true,
                employees: {
                    select: {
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
        const personal = asset.employee_id ? await this.listMine(asset.employee_id) : [];
        return { ...asset, assignment: personal.find((row) => row.id === asset.id)?.assignment ?? null };
    }
    async getEmployeeBranchId(employeeId: string) {
        return (await this.getEmployeeScope(employeeId)).branch_id;
    }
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
    async getScope(id: string) {
        const asset = await prisma.it_assets.findFirst({
            where: { id, deleted_at: null },
            select: {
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
            branchId: asset.branch_id,
            employeeId: asset.employee_id,
            employee_id: asset.employee_id,
            employees: asset.employees ?? null,
        };
    }
    private normalize(data: Input) {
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
    private validateWarranty(data: Input) {
        const day = (value: unknown) =>
            value instanceof Date ? value.toISOString().slice(0, 10) : typeof value === 'string' ? value : null;
        const from = day(data.warranty_from),
            to = day(data.warranty_to);
        if (from && to && to < from) throw new ValidationError('Warranty To must be on or after Warranty From');
    }
    // Assets may be assigned across business units; callers check access to both the asset's and the employee's unit.
    private async employee(tx: Tx, id: string, forAssignment = true) {
        const employee = await tx.employees.findFirst({ where: { id, deleted_at: null } });
        if (!employee) throw new NotFoundError('Employee not found');
        if (forAssignment && employee.status !== 'active')
            throw new ValidationError('Only active employees can receive assets');
        return employee;
    }
    private async currentAssignment(tx: Tx, assetId: string, employeeId: string | null) {
        if (!employeeId) return null;
        const open = await tx.it_asset_assignments.findMany({
            where: { asset_id: assetId, assignment_deleted: false, returned_at: null },
            include: { assignment_event: true },
            take: 2,
        });
        if (open.length > 1)
            throw new ConflictError('Assignment history is ambiguous. Review this asset before returning it');
        const cycle = open[0];
        if (!cycle) return null; // A legacy holding may have no recorded assignment date.
        if (cycle.employee_id !== employeeId)
            throw new ConflictError('Asset holder does not match its open assignment. Review its history');
        if (!cycle.assignment_event)
            throw new ConflictError('The open assignment has no source record. Review its history');
        const source = cycle.assignment_event;
        const resolved = await resolveAssetRecord(tx, source);
        return { ...source, metadata: {
            ...resolved.metadata,
            assignment_id: cycle.id,
            employee_id: cycle.employee_id,
            assigned_at: cycle.assigned_at?.toISOString() ?? null,
            effective_date: cycle.assigned_at?.toISOString().slice(0, 10) ?? null,
        } as Prisma.JsonObject };
    }
    private async event(
        tx: Tx,
        asset: it_assets,
        action: string,
        actor: string,
        employeeId = asset.employee_id,
        record: AssetRecordInfo = {},
    ) {
        const employee = employeeId ? await tx.employees.findFirst({ where: { id: employeeId } }) : null;
        const latest = action === 'Returned' ? await this.currentAssignment(tx, asset.id, employeeId) : null;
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
                    // Display name first, as the Leave form shows it.
                    employee_name: employee
                        ? employee.display_name?.replace(/\s+/g, ' ').trim() || `${employee.last_name} ${employee.first_name}`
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
                    ...(action === 'Assigned' && record.assign_for
                        ? {
                              assign_for: record.assign_for,
                              to_date_never: record.to_date_never,
                              to_date: record.to_date ?? null,
                          }
                        : {}),
                    ...(action === 'Assigned'
                        ? {
                              assign_note: record.assign_note ?? null,
                              ...(record.attachments !== undefined ? { attachments: record.attachments } : {}),
                              assignment_id: randomUUID(),
                              assigned_at: record.date ? `${record.date}T00:00:00.000Z` : new Date().toISOString(),
                          }
                        : {}),
                    ...(action === 'Returned'
                        ? {
                              return_note: record.return_note ?? null,
                              ...(record.attachments !== undefined ? { attachments: record.attachments } : {}),
                              assign_for: previous?.assign_for ?? null,
                              to_date_never: previous?.to_date_never ?? null,
                              to_date: previous?.to_date ?? null,
                              assignment_id: sameAssignment ? (previous?.assignment_id ?? randomUUID()) : randomUUID(),
                              assigned_at: sameAssignment
                                  ? assignedDate && assignedDate !== String(previous?.assigned_at ?? '').slice(0, 10)
                                      ? `${assignedDate}T00:00:00.000Z`
                                      : (previous?.assigned_at ?? null)
                                  : null,
                          }
                        : {}),
                } as Prisma.InputJsonObject,
            },
        });
        await syncAssetAssignment(tx, event);
        return event;
    }
    private async change(tx: Tx, existing: it_assets, data: Input) {
        data = await resolveAssetStatus(tx, data, existing);
        // Compare the lifecycle state read above so concurrent assignments cannot overwrite each other.
        const result = await tx.it_assets.updateMany({
            where: {
                id: existing.id,
                deleted_at: null,
                employee_id: existing.employee_id,
                status: existing.status,
                asset_status_id: existing.asset_status_id,
                branch_id: existing.branch_id,
            },
            data: this.normalize(data) as Prisma.it_assetsUncheckedUpdateManyInput,
        });
        if (result.count !== 1) throw new ConflictError('Asset changed. Refresh and try again');
        return tx.it_assets.findUniqueOrThrow({ where: { id: existing.id } });
    }
    async assignByTags(
        employeeId: string,
        tags: string[],
        branchId: string | null,
        actor: string,
        includeUnscoped = false,
        orgScope?: AssetOrgScope,
    ) {
        const uniqueTags = [...new Set(tags)];
        return prisma.$transaction(async (tx) => {
            const employee = await this.employee(tx, employeeId);
            const assets = await tx.it_assets.findMany({
                where: {
                    asset_tag: { in: uniqueTags },
                    deleted_at: null,
                    ...(includeUnscoped && employee.branch_id
                        ? { OR: [{ branch_id: employee.branch_id }, { branch_id: null }] }
                        : { branch_id: employee.branch_id }),
                },
            });
            if (
                assets.length !== uniqueTags.length ||
                uniqueTags.some((tag) => assets.filter((asset) => asset.asset_tag === tag).length !== 1)
            ) {
                throw new ConflictError('Some asset tags are missing, ambiguous, or outside the employee branch');
            }
            for (const asset of assets) {
                if (orgScope?.restricted && !canAccessAssetInOrg(orgScope, asset))
                    throw new ForbiddenError('You can only assign assets within your department or division');
                if (asset.employee_id || asset.status !== 'inventory')
                    throw new ConflictError('Only unassigned inventory assets can be assigned');
                const updated = await this.change(tx, asset, {
                    employee_id: employeeId,
                    status: 'active',
                    branch_id: employee.branch_id,
                });
                await this.event(tx, updated, 'Assigned', actor);
            }
            return { count: assets.length };
        });
    }
    async create(data: Input, actor: string) {
        return prisma.$transaction(
            async (tx) => {
                if (!data.branch_id && data.employee_id)
                    data = {
                        ...data,
                        branch_id: (await this.employee(tx, data.employee_id as string)).branch_id,
                    };
                const quantity = Number(data.quantity ?? 1);
                if (quantity > 1 && data.asset_tag)
                    throw new ValidationError(
                        'Leave Asset Tag ID blank for bulk creation; each unit receives its own tag',
                    );
                const policy = await applyAssetCategoryPolicy(tx, data);
                const rows = [];
                for (let index = 0; index < policy.quantity; index++)
                    rows.push(await this.createInTransaction(tx, { ...data, quantity: 1 }, actor));
                return { ...rows[0], created_count: rows.length };
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 },
        );
    }
    async importAssets(branchId: string, assets: Input[], actor: string) {
        return prisma.$transaction(
            async (tx) => {
                const tags = assets
                    .map((asset) => (typeof asset.asset_tag === 'string' ? asset.asset_tag.trim() : ''))
                    .filter(Boolean);
                const existing = tags.length
                    ? await tx.it_assets.findFirst({
                          where: {
                              deleted_at: null,
                              branch_id: branchId,
                              OR: tags.map((tag) => ({ asset_tag: { equals: tag, mode: 'insensitive' as const } })),
                          },
                      })
                    : null;
                if (existing)
                    throw new ConflictError(`Asset tag "${existing.asset_tag}" already exists in this business unit`);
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
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 },
        );
    }
    private async createInTransaction(tx: Tx, data: Input, actor: string) {
        const policy = await applyAssetCategoryPolicy(tx, data);
        data = { ...policy.data };
        delete data.quantity;
        await validateAssetPurpose(tx, data);
        this.validateWarranty(data);
        const employeeId = data.employee_id as string | null | undefined;
        const employee = employeeId ? await this.employee(tx, employeeId) : null;
        const status = data.status ?? (employeeId ? 'active' : 'inventory');
        data = await resolveAssetStatus(tx, { ...data, status });
        if ((employeeId && status !== 'active') || (!employeeId && status === 'active'))
            throw new ValidationError('Active assets must have an assigned employee');
        const branchId = (data.branch_id ?? employee?.branch_id ?? null) as string | null;
        await validateAssetBrand(tx, { ...data, branch_id: branchId });
        const tag = policy.tagging
            ? (data.asset_tag as string | undefined)?.trim() ||
              (branchId ? await nextAssetTag(tx, branchId, String(data.category || ''), true) : `AST-${randomUUID()}`)
            : null;
        const asset = await tx.it_assets.create({
            data: this.normalize({
                ...data,
                employee_id: employeeId ?? null,
                status,
                asset_tag: tag,
                branch_id: branchId,
            }) as Prisma.it_assetsUncheckedCreateInput,
        });
        await this.event(tx, asset, 'Created', actor);
        if (employeeId) await this.event(tx, asset, 'Assigned', actor);
        return asset;
    }
    async update(
        id: string,
        data: Input,
        actor: string,
        expectedBranchId: string | null,
        returnOnly = false,
        expectedEmployeeId?: string,
        record: AssetRecordInfo = {},
    ) {
        return prisma.$transaction(
            (tx) =>
                this.updateInTransaction(tx, id, data, actor, expectedBranchId, returnOnly, expectedEmployeeId, record),
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
    }
    private async updateInTransaction(
        tx: Tx,
        id: string,
        data: Input,
        actor: string,
        expectedBranchId: string | null,
        returnOnly = false,
        expectedEmployeeId?: string,
        record: AssetRecordInfo = {},
        inventoryOnly = false,
    ) {
        const existing = await tx.it_assets.findFirst({ where: { id, deleted_at: null } });
        if (!existing) throw new NotFoundError('IT asset not found');
        await validateAssetPurpose(tx, data, existing);
        await validateAssetBrand(tx, data, existing);
        this.validateWarranty({ ...existing, ...data });
        if (Object.hasOwn(data, 'quantity') && data.quantity !== 1)
            throw new ValidationError('Add new units through Create Asset Inventory');
        // Lifecycle-only actions must continue to work for legacy assets after policy changes.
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
        if (inventoryOnly && (existing.employee_id || existing.status !== 'inventory'))
            throw new ConflictError('Only unassigned inventory assets can be assigned');
        if (existing.branch_id !== expectedBranchId)
            throw new ConflictError('Asset branch changed. Refresh and try again');
        if (returnOnly && (!existing.employee_id || existing.employee_id !== expectedEmployeeId))
            throw new ConflictError('Asset assignment changed. Refresh before returning it');
        if (returnOnly && record.expected_assignment_id) {
            const latest = await this.currentAssignment(tx, id, existing.employee_id);
            if ((latest?.metadata as Record<string, unknown> | null)?.assignment_id !== record.expected_assignment_id)
                throw new ConflictError('Asset assignment changed. Refresh before returning it');
        }
        const employeeId = (Object.hasOwn(data, 'employee_id') ? data.employee_id : existing.employee_id) as
            string | null;
        const assigning = Boolean(employeeId && employeeId !== existing.employee_id);
        const returning = Boolean(existing.employee_id && !employeeId);
        if (returning && !returnOnly) throw new ValidationError('Use the return action to return an assigned asset');
        if (assigning && (existing.employee_id || existing.status !== 'inventory'))
            throw new ConflictError('Return the asset to inventory before assigning it');
        if (existing.employee_id && Object.hasOwn(data, 'branch_id') && data.branch_id !== existing.branch_id)
            throw new ConflictError('Return the asset before transferring it to another branch');
        let branchId = (Object.hasOwn(data, 'branch_id') ? data.branch_id : existing.branch_id) as string | null;
        if (employeeId) {
            const employee = await this.employee(tx, employeeId, assigning);
            branchId ??= employee.branch_id;
        }
        const status = data.status ?? (assigning ? 'active' : returning ? 'inventory' : existing.status);
        if ((employeeId && status !== 'active') || (!employeeId && status === 'active'))
            throw new ValidationError(
                'Return assigned assets before changing their status; active assets require an employee',
            );
        const updated = await this.change(tx, existing, {
            ...data,
            employee_id: employeeId,
            branch_id: branchId,
            status,
        });
        if (returning) await this.event(tx, updated, 'Returned', actor, existing.employee_id, record);
        else
            await this.event(
                tx,
                updated,
                assigning
                    ? 'Assigned'
                    : status !== existing.status
                      ? status === 'maintenance'
                          ? 'Maintenance'
                          : 'Status Change'
                      : 'Updated',
                actor,
                updated.employee_id,
                record,
            );
        return updated;
    }
    async assignBatch(
        employeeId: string,
        assignments: Array<AssetRecordInfo & { asset_id: string }>,
        actor: string,
        scopes: Map<string, string | null>,
    ) {
        return prisma.$transaction(
            async (tx) => {
                const results = [];
                for (const { asset_id, ...record } of assignments) {
                    results.push(
                        await this.updateInTransaction(
                            tx,
                            asset_id,
                            { employee_id: employeeId, status: 'active' },
                            actor,
                            scopes.get(asset_id)!,
                            false,
                            undefined,
                            record,
                            true,
                        ),
                    );
                }
                return results;
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
    }
    async returnBatch(
        employeeId: string,
        assets: Array<{ asset_id: string; expected_assignment_id: string | null; return_note?: string }>,
        record: AssetRecordInfo,
        actor: string,
        scopes: Map<string, string | null>,
    ) {
        return prisma.$transaction(
            async (tx) => {
                const results = [];
                for (const { asset_id, expected_assignment_id, return_note } of assets) {
                    if (expected_assignment_id === null && (await this.currentAssignment(tx, asset_id, employeeId)))
                        throw new ConflictError('Asset assignment changed. Refresh before returning it');
                    results.push(
                        await this.updateInTransaction(
                            tx,
                            asset_id,
                            { employee_id: null, status: 'inventory' },
                            actor,
                            scopes.get(asset_id)!,
                            true,
                            employeeId,
                            { ...record, return_note, expected_assignment_id: expected_assignment_id ?? undefined },
                        ),
                    );
                }
                return results;
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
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
        targetBranchId: string | null,
    ) {
        const meta = (await resolveAssetRecord(tx, source)).metadata;
        const employeeId = typeof meta.employee_id === 'string' ? meta.employee_id : null;
        const assignmentId = typeof meta.assignment_id === 'string' ? meta.assignment_id : null;
        if (!employeeId || !assignmentId)
            throw new ConflictError('This older record cannot change employee or asset. Delete it and create a new one');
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
                throw new ConflictError('This asset has newer assignment records. Edit the latest record instead');
        if (source.action === 'Returned') {
            if (asset.employee_id || asset.status !== 'inventory')
                throw new ConflictError('This asset was assigned again after this return. Edit the latest record instead');
            await this.revertRecord(tx, source, revision, actor);
            await this.change(tx, asset, { employee_id: employeeId, status: 'active' });
            const target = await tx.it_assets.findFirst({ where: { id: values.asset_id, deleted_at: null } });
            if (!target || target.employee_id !== values.employee_id)
                throw new ValidationError('The selected asset is not assigned to the selected employee');
            const open = await this.currentAssignment(tx, target.id, values.employee_id);
            return this.updateInTransaction(
                tx,
                target.id,
                { employee_id: null, status: 'inventory' },
                actor,
                targetBranchId,
                true,
                values.employee_id,
                {
                    date: values.date,
                    remark: values.remark,
                    return_note: values.return_note,
                    attachments: values.attachments,
                    expected_assignment_id:
                        typeof (open?.metadata as Record<string, unknown> | null)?.assignment_id === 'string'
                            ? ((open!.metadata as Record<string, unknown>).assignment_id as string)
                            : undefined,
                },
            );
        }
        const open = await this.currentAssignment(tx, asset.id, employeeId);
        if (
            asset.employee_id !== employeeId ||
            asset.status !== 'active' ||
            (open?.metadata as Record<string, unknown> | null)?.assignment_id !== assignmentId
        )
            throw new ConflictError('Only an active assignment can change employee or asset. Edit its return record instead');
        await this.revertRecord(tx, source, revision, actor);
        await this.change(tx, asset, { employee_id: null, status: 'inventory' });
        const target = await tx.it_assets.findFirst({ where: { id: values.asset_id, deleted_at: null } });
        if (!target || target.employee_id || target.status !== 'inventory')
            throw new ValidationError('The selected asset is not available for assignment');
        return this.updateInTransaction(
            tx,
            target.id,
            { employee_id: values.employee_id, status: 'active' },
            actor,
            targetBranchId,
            false,
            undefined,
            {
                date: values.date,
                remark: values.remark,
                assign_for: values.assign_for,
                assign_note: values.assign_note,
                attachments: values.attachments,
                to_date_never: values.to_date_never,
                to_date: values.to_date ?? null,
            },
            true,
        );
    }
    async forceDeleteAssignmentInTransaction(tx: Tx, source: audit_logs, revision: string, actor: string) {
        if (source.action !== 'Assigned' || !source.entity_id)
            throw new ValidationError('Only a current assignment can be force deleted');
        const asset = await tx.it_assets.findFirst({ where: { id: source.entity_id, deleted_at: null } });
        const meta = source.metadata as Record<string, unknown> | null;
        if (!asset || asset.status !== 'active' || !asset.employee_id || asset.employee_id !== meta?.employee_id)
            throw new ConflictError('This assignment is no longer current. Refresh and try again');
        const current = await this.currentAssignment(tx, asset.id, asset.employee_id);
        if (current?.id !== source.id)
            throw new ConflictError('This assignment is no longer current. Refresh and try again');
        await this.change(tx, asset, { employee_id: null, status: 'inventory' });
        return this.revertRecord(tx, source, revision, actor, true);
    }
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
                description: `${source.action} record ${force ? 'force deleted' : 'replaced by an edit'}: ${meta.asset_name || source.entity_id}`,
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
     * Asset Change Status: moves an asset (in stock or assigned) to another business unit and/or site and records
     * a movement entry. Applied immediately; the effective date is kept for history.
     * Logged as the DB-allowed 'Status Change' action; its `status_type` marks it as an asset Change Status.
     */
    async changeStatus(
        id: string,
        input: { type_id: string; effective_date: string; branch_id: string; site: string; remark?: string; expected_branch_id: string | null; attachments?: Array<{ name: string; url: string }> },
        actor: string,
    ) {
        return prisma.$transaction(
            async (tx) => {
                const existing = await tx.it_assets.findFirst({ where: { id, deleted_at: null } });
                if (!existing) throw new NotFoundError('IT asset not found');
                if (existing.branch_id !== input.expected_branch_id)
                    throw new ConflictError('Asset changed. Refresh and try again');
                const site = input.site.trim();
                if (existing.branch_id === input.branch_id && (existing.site ?? '') === site)
                    throw new ValidationError('Choose a different business unit or site');
                const saved = await readSharedAssetSetting<{ id: string; name: string; status: string }>(
                    tx,
                    SHARED_ASSET_SETTING_KEYS.statusTypes,
                    'statusTypes',
                    existing.branch_id,
                );
                const type = (saved.items ?? DEFAULT_ASSET_STATUS_TYPES).find((item) => item.id === input.type_id);
                if (!type || type.status !== 'Active') throw new ValidationError('Choose an active change status type');
                if (existing.branch_id !== input.branch_id) {
                    // Tags and serial numbers are unique per business unit.
                    const clash = await tx.it_assets.findFirst({
                        where: {
                            id: { not: id },
                            deleted_at: null,
                            branch_id: input.branch_id,
                            OR: [
                                ...(existing.asset_tag ? [{ asset_tag: existing.asset_tag }] : []),
                                ...(existing.serial_number ? [{ serial_number: existing.serial_number }] : []),
                            ],
                        },
                        select: { asset_tag: true, serial_number: true },
                    });
                    if (clash)
                        throw new ConflictError(
                            clash.asset_tag && clash.asset_tag === existing.asset_tag
                                ? 'Asset Tag ID already exists in the target business unit'
                                : 'Serial Number already exists in the target business unit',
                        );
                }
                const branches = await tx.branches.findMany({
                    where: { id: { in: [existing.branch_id, input.branch_id].filter((value): value is string => !!value) } },
                    select: { id: true, name: true },
                });
                const branchName = (branchId: string | null) => branches.find((branch) => branch.id === branchId)?.name ?? null;
                const updated = await this.change(tx, existing, { branch_id: input.branch_id, site });
                await tx.audit_logs.create({
                    data: {
                        module: 'it',
                        entity_type: 'it_asset',
                        entity_id: id,
                        action: 'Status Change',
                        actor_name: actor,
                        branch_id: input.branch_id,
                        description: `Status Changed (${type.name}): ${existing.name} (${existing.asset_tag || 'No tag'})`,
                        metadata: {
                            asset_name: existing.name,
                            asset_tag: existing.asset_tag,
                            serial_number: existing.serial_number,
                            brand: existing.brand,
                            branch_model: existing.branch_model,
                            specs: existing.specs,
                            asset_category: existing.category,
                            asset_type: existing.type,
                            use_for: existing.use_for,
                            accessory: existing.description,
                            condition: existing.condition,
                            condition_notes: existing.condition_notes,
                            asset_status: existing.status,
                            asset_status_id: existing.asset_status_id,
                            photo_url: existing.photo_url,
                            status_type_id: type.id,
                            status_type: type.name,
                            effective_date: input.effective_date,
                            transfer_state: 'applied',
                            from_branch_id: existing.branch_id,
                            from_branch_name: branchName(existing.branch_id),
                            to_branch_id: input.branch_id,
                            to_branch_name: branchName(input.branch_id),
                            from_site: existing.site,
                            to_site: site,
                            remark: input.remark?.trim() || null,
                            attachments: input.attachments || [],
                        } as Prisma.InputJsonObject,
                    },
                });
                return updated;
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
    }
    /** Correct a transfer while keeping its source evidence and original location intact. */
    async editStatusChangeInTransaction(
        tx: Tx, source: audit_logs,
        input: { expected_revision: string; type_id: string; effective_date: string; branch_id: string; site: string; remark?: string; attachments?: Array<{ name: string; url: string }> },
        actor: string,
    ) {
        const current = await resolveAssetRecord(tx, source);
        const meta = current.metadata;
        if (current.deleted || current.revision !== input.expected_revision)
            throw new ConflictError('Transfer changed. Refresh and try again');
        if (!source.entity_id || !meta.status_type) throw new NotFoundError('Transfer not found');
        const asset = await tx.it_assets.findFirst({ where: { id: source.entity_id, deleted_at: null } });
        if (!asset) throw new NotFoundError('Asset not found');
        const settings = await readSharedAssetSetting<{ id: string; name: string; status: string }>(tx,
            SHARED_ASSET_SETTING_KEYS.statusTypes, 'statusTypes', asset.branch_id);
        const type = (settings.items ?? DEFAULT_ASSET_STATUS_TYPES).find(item => item.id === input.type_id);
        if (!type || (type.status !== 'Active' && meta.status_type_id !== type.id))
            throw new ValidationError('Choose an active change status type');
        const branch = await tx.branches.findFirst({ where: { id: input.branch_id, deleted_at: null, status: 'active' } });
        if (!branch) throw new ValidationError('Choose an active business unit');
        const destinationChanged = input.branch_id !== meta.to_branch_id || input.site !== meta.to_site;
        if (destinationChanged) {
            const later = await tx.audit_logs.findFirst({ where: { module: 'it', entity_type: 'it_asset', entity_id: asset.id,
                action: 'Status Change', metadata: { path: ['status_type'], not: Prisma.DbNull },
                OR: [{ created_at: { gt: source.created_at } }, { created_at: source.created_at, id: { gt: source.id } }],
            } });
            // Deleted movement entries still represent a real location change.
            if (later || asset.branch_id !== meta.to_branch_id || (asset.site ?? '') !== (meta.to_site ?? ''))
                throw new ConflictError('Only the latest transfer can change destination. Create a new transfer for this asset');
            if (input.branch_id === meta.from_branch_id && input.site === (meta.from_site ?? ''))
                throw new ValidationError('Transfer destination must differ from its original location');
            const site = await tx.work_locations.findFirst({ where: { branch_id: input.branch_id, name: input.site, deleted_at: null } });
            if (!site) throw new ValidationError('Choose a site in the selected business unit');
            if (asset.branch_id !== input.branch_id && (asset.asset_tag || asset.serial_number)) {
                const clash = await tx.it_assets.findFirst({ where: { id: { not: asset.id }, branch_id: input.branch_id, deleted_at: null,
                    OR: [...(asset.asset_tag ? [{ asset_tag: asset.asset_tag }] : []), ...(asset.serial_number ? [{ serial_number: asset.serial_number }] : [])],
                } });
                if (clash) throw new ConflictError('Asset tag or serial number already exists in the target business unit');
            }

        }
        if (destinationChanged) await applyTransferLocation(tx, asset, input.branch_id, input.site);
        return tx.audit_logs.create({ data: {
            module: 'it', entity_type: 'it_asset_record', entity_id: source.id, action: 'Record Updated',
            branch_id: input.branch_id, actor_name: actor, description: `Transfer corrected: ${asset.name}`,
            metadata: { record_id: source.id, previous_revision: current.revision, record_action: 'Status Change',
                asset_name: meta.asset_name ?? asset.name, asset_tag: meta.asset_tag ?? asset.asset_tag,
                status_type_id: type.id, status_type: type.name, effective_date: input.effective_date, transfer_state: 'applied',
                to_branch_id: input.branch_id, to_branch_name: branch.name, to_site: input.site,
                remark: input.remark?.trim() || null, attachments: input.attachments ?? [],
            } as Prisma.InputJsonObject,
        } });
    }
    /**
     * Deletes an asset Change Status entry from the movement history. Audit-safe: the original event is
     * kept and a 'Record Deleted' change marks it deleted. The asset itself is not moved back.
     */
    async deleteStatusChange(eventId: string, actor: string) {
        return prisma.$transaction(
            async (tx) => {
                const source = await tx.audit_logs.findFirst({
                    where: { id: eventId, module: 'it', entity_type: 'it_asset', action: 'Status Change' },
                });
                const meta = source?.metadata as Record<string, unknown> | null;
                if (!source || !meta?.status_type) throw new NotFoundError('Change status record not found');
                const current = await resolveAssetRecord(tx, source);
                if (current.deleted) throw new ConflictError('This record was already deleted. Refresh and try again');
                return tx.audit_logs.create({
                    data: {
                        module: 'it',
                        entity_type: 'it_asset_record',
                        entity_id: source.id,
                        branch_id: source.branch_id,
                        action: 'Record Deleted',
                        actor_name: actor,
                        description: `Status Change record deleted: ${meta.asset_name || source.entity_id}`,
                        metadata: {
                            record_id: source.id,
                            previous_revision: current.revision,
                            record_action: 'Status Change',
                            asset_name: meta.asset_name ?? null,
                            asset_tag: meta.asset_tag ?? null,
                        } as Prisma.InputJsonObject,
                    },
                });
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
    }
    async returnAsset(
        id: string,
        actor: string,
        expectedBranchId: string | null,
        expectedEmployeeId: string,
        record: AssetRecordInfo = {},
    ) {
        return this.update(
            id,
            { employee_id: null, status: 'inventory' },
            actor,
            expectedBranchId,
            true,
            expectedEmployeeId,
            record,
        );
    }
    async remove(id: string, actor: string, expectedBranchId: string | null) {
        return prisma.$transaction(async (tx) => {
            const existing = await tx.it_assets.findFirst({ where: { id, deleted_at: null } });
            if (!existing) throw new NotFoundError('IT asset not found');
            if (existing.branch_id !== expectedBranchId)
                throw new ConflictError('Asset branch changed. Refresh and try again');
            if (existing.employee_id) throw new ConflictError('Return the assigned asset before deleting it');
            const updated = await this.change(tx, existing, { deleted_at: new Date(), deleted_by: actor });
            await this.event(tx, updated, 'Deleted', actor);
            return updated;
        });
    }
}
export const itAssetService = new ItAssetService();
