import { prisma } from '../../../../config/database.js';
import { readSharedAssetSetting, SHARED_ASSET_SETTING_KEYS } from '../../assets/services/shared-asset-settings.js';
import {
  type AssetOrgScope,
  canAccessAssetInOrg,
  canAccessEmployeeInOrg,
  UNRESTRICTED_ORG_SCOPE,
} from '../../assets/services/asset-org-scope.js';

const employeeSummary = {
  id: true, first_name: true, last_name: true, display_name: true, department: true, division: true, avatar_url: true,
  employee_code: true, position: true, employment_type: true, contract_type: true, join_date: true,
  status: true, line_manager: true, reports_to: true, head_of_department_id: true,
  work_locations: { select: { name: true } },
} as const;

interface DataAccess {
  branchId: string | null;
  global: boolean;
  isSuperAdmin?: boolean;
  isChairperson?: boolean;
  hasModule?: boolean;
  scopedByOrg?: boolean;
  canManageSettings?: boolean;
  orgScope?: AssetOrgScope;
}

/** Prisma returns prices as Decimal; the API sends plain numbers. */
const withNumericPrice = <T extends { price: unknown }>(asset: T) => ({ ...asset, price: asset.price == null ? null : Number(asset.price) });

export class ItManagementDataService {
  /** Assets moved out of `branchId` by Change Status (not deleted, not already in `currentIds`). */
  private async movedOutAssetIds(branchId: string, currentIds: string[]) {
    // Deleted change status records no longer link an asset to its old BU.
    const deleted = await prisma.audit_logs.findMany({
      where: { module: 'it', entity_type: 'it_asset_record', action: 'Record Deleted', metadata: { path: ['record_action'], equals: 'Status Change' } },
      select: { entity_id: true },
    });
    const changes = await prisma.audit_logs.findMany({
      where: {
        module: 'it',
        entity_type: 'it_asset',
        action: 'Status Change',
        metadata: { path: ['from_branch_id'], equals: branchId },
        NOT: { id: { in: deleted.flatMap((change) => (change.entity_id ? [change.entity_id] : [])) } },
      },
      select: { entity_id: true },
    });
    const current = new Set(currentIds);
    return [...new Set(changes.flatMap((change) => (change.entity_id && !current.has(change.entity_id) ? [change.entity_id] : [])))];
  }

  /** `allBranches` (super admin only, checked by the controller) loads every business unit at once. */
  async getData(branchId: string | null, accessOrBranch: DataAccess | string | null, globalFlag = false, allBranches = false) {
    const access: DataAccess =
      accessOrBranch && typeof accessOrBranch === 'object'
        ? accessOrBranch
        : { branchId: accessOrBranch, global: globalFlag };
    const global = access.global;
    const orgScope = access.orgScope ?? UNRESTRICTED_ORG_SCOPE();

    const [branches, sharedCategories, activeDepts, activeDivs, assetStatuses] = await Promise.all([
      prisma.branches.findMany({
        where: { deleted_at: null, ...(!global && !allBranches ? { id: access.branchId ?? '00000000-0000-0000-0000-000000000000' } : {}) },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      readSharedAssetSetting(prisma, SHARED_ASSET_SETTING_KEYS.categories, 'categories', branchId),
      prisma.departments.findMany({
        where: { deleted_at: null, status: 'active' },
        select: { id: true, name: true, branch_id: true },
        orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
      }),
      prisma.divisions
        ? prisma.divisions.findMany({
            where: { deleted_at: null, status: 'active' },
            select: { id: true, name: true, branch_id: true },
            orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
          })
        : Promise.resolve([] as Array<{ id: string; name: string; branch_id: string | null }>),
      prisma.it_asset_statuses.findMany({ orderBy: { name: 'asc' } }),
    ]);

    const scopedDeptList = access.scopedByOrg
      ? orgScope.departmentNames
      : [...new Set(activeDepts.filter((d) => !branchId || !d.branch_id || d.branch_id === branchId).map((d) => d.name))];
    const scopedDivList = access.scopedByOrg
      ? orgScope.divisionNames
      : [...new Set(activeDivs.filter((d) => !branchId || !d.branch_id || d.branch_id === branchId).map((d) => d.name))];

    const accessScope = {
      tier: access.isSuperAdmin ? ('all' as const) : access.scopedByOrg ? ('department_division' as const) : ('branch' as const),
      canManage: !access.isChairperson && (access.hasModule ?? true),
      canManageSettings: access.canManageSettings ?? (!access.isChairperson && !access.scopedByOrg),
      departments: scopedDeptList,
      divisions: scopedDivList,
    };

    if (!branchId && !allBranches) {
      return {
        branches,
        assetStatuses,
        assets: [],
        tickets: [],
        employees: [],
        history: [],
        categories: sharedCategories.items,
        categoryVersion: sharedCategories.version,
        accessScope,
      };
    }

    // Rows for the selected business unit (global roles also see unassigned rows); all units for super admins.
    const scopeWhere = allBranches ? {} : global ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : { branch_id: branchId };
    const [assets, tickets, employees, history] = await Promise.all([
      prisma.it_assets.findMany({
        where: { deleted_at: null, ...scopeWhere },
        include: { status_definition: true, employees: { select: employeeSummary }, branches: { select: { id: true, name: true } } },
        orderBy: { created_at: 'desc' },
      }),
      prisma.it_tickets.findMany({
        where: { deleted_at: null, ...scopeWhere },
        include: { branches: { select: { id: true, name: true } } },
        orderBy: { created_at: 'desc' },
      }),
      prisma.employees.findMany({
        // Assets can be assigned across business units: users with all-unit access see every employee.
        where: { deleted_at: null, ...(global || allBranches ? {} : { branch_id: branchId }) },
        select: {
          ...employeeSummary, role: true, branch_id: true, site: true, head_of_department: true,
          branches: { select: { name: true } },
        },
        orderBy: { first_name: 'asc' },
      }),
      prisma.audit_logs.findMany({
        where: { module: 'it', entity_type: { in: ['it_asset', 'it_asset_record'] }, action: { in: ['Created', 'Assigned', 'Returned', 'Updated', 'Maintenance', 'Status Change', 'Deleted', 'Record Updated', 'Record Deleted', 'Transfer Planned', 'Transfer Cancelled'] }, ...scopeWhere },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    ]);

    // Assets moved OUT of this business unit by Change Status stay listed on Asset Movement (shown with
    // their current BU and site), so the old BU keeps its records. Only the Movement page uses them.
    const movedOutIds = branchId && !allBranches ? await this.movedOutAssetIds(branchId, assets.map((asset) => asset.id)) : [];
    const movedOutAssets = movedOutIds.length
      ? await prisma.it_assets.findMany({
          where: { id: { in: movedOutIds }, deleted_at: null },
          include: { status_definition: true, employees: { select: employeeSummary }, branches: { select: { id: true, name: true } } },
        })
      : [];

    // History follows the asset: assets moved here by Change Status (Transfer BU) keep the events
    // recorded under their previous business unit, including later corrections to those records.
    const seenEvents = new Set(history.map((event) => event.id));
    const trackedAssetIds = [...assets, ...movedOutAssets].map((asset) => asset.id);
    const movedHistory = trackedAssetIds.length
      ? await prisma.audit_logs.findMany({
          where: {
            module: 'it',
            entity_type: 'it_asset',
            entity_id: { in: trackedAssetIds },
            id: { notIn: [...seenEvents] },
          },
        })
      : [];
    const recordChanges = movedHistory.length
      ? await prisma.audit_logs.findMany({
          where: {
            module: 'it',
            entity_type: 'it_asset_record',
            entity_id: { in: movedHistory.map((event) => event.id) },
            id: { notIn: [...seenEvents] },
          },
        })
      : [];
    if (movedHistory.length || recordChanges.length) {
      history.push(...movedHistory, ...recordChanges);
      history.sort((a, b) => b.created_at.getTime() - a.created_at.getTime() || b.id.localeCompare(a.id));
    }

    const visibleEmployees = access.scopedByOrg
      ? employees.filter((employee) => canAccessEmployeeInOrg(orgScope, employee))
      : employees;
    const visibleAssets = access.scopedByOrg
      ? assets.filter((asset) => canAccessAssetInOrg(orgScope, asset, asset.employees))
      : assets;
    const visibleMovedOut = access.scopedByOrg
      ? movedOutAssets.filter((asset) => canAccessAssetInOrg(orgScope, asset, asset.employees))
      : movedOutAssets;
    const visibleAssetIds = new Set([...visibleAssets, ...visibleMovedOut].map((asset) => asset.id));
    const visibleEmployeeIds = new Set(visibleEmployees.map((employee) => employee.id));
    const visibleHistory = access.scopedByOrg
      ? history.filter((event) => {
          if (event.entity_id && visibleAssetIds.has(event.entity_id)) return true;
          const meta = event.metadata as Record<string, unknown> | null;
          if (!meta) return false;
          const metaEmployeeId = typeof meta.employee_id === 'string' ? meta.employee_id : '';
          if (metaEmployeeId && visibleEmployeeIds.has(metaEmployeeId)) return true;
          return canAccessAssetInOrg(orgScope, {
            department: typeof meta.department === 'string' ? meta.department : null,
            division: typeof meta.division === 'string' ? meta.division : null,
            employee_id: metaEmployeeId || null,
          });
        })
      : history;

    // Names for the employee card (same fields as the Leave form): supervisor and head of department.
    const personIds = [...new Set(visibleEmployees.flatMap((employee) =>
      [employee.reports_to, employee.head_of_department_id].filter((id): id is string => !!id)))];
    const people = personIds.length
      ? await prisma.employees.findMany({ where: { id: { in: personIds } }, select: { id: true, first_name: true, last_name: true } })
      : [];
    const personName = new Map(people.map((person) => [person.id, `${person.last_name} ${person.first_name}`.trim()]));
    // Fallback used by the Leave form: the head configured on the employee's department.
    const departmentNames = [...new Set(visibleEmployees.flatMap((employee) => employee.department?.trim() ? [employee.department.trim()] : []))];
    const departments = departmentNames.length
      ? await prisma.departments.findMany({
          where: { name: { in: departmentNames, mode: 'insensitive' }, ...(allBranches ? {} : { OR: [{ branch_id: branchId }, { branch_id: null }] }) },
          select: { name: true, branch_id: true, head_of_department_name: true },
        })
      : [];
    const departmentHead = new Map<string, string>();
    // Business-unit specific departments win over shared (no business unit) ones.
    for (const department of [...departments].sort((a, b) => Number(!!a.branch_id) - Number(!!b.branch_id))) {
      const head = department.head_of_department_name?.trim();
      if (department.name && head && !['—', '---', 'none'].includes(head.toLowerCase())) departmentHead.set(department.name.trim().toLowerCase(), head);
    }
    const meaningful = (value?: string | null) => {
      const text = value?.trim();
      return text && !['—', '---', 'none'].includes(text.toLowerCase()) ? text : null;
    };
    const employeesWithNames = visibleEmployees.map((employee) => {
      const supervisor = (employee.reports_to && personName.get(employee.reports_to)) || meaningful(employee.line_manager);
      const head =
        meaningful(employee.head_of_department) ||
        (employee.head_of_department_id ? personName.get(employee.head_of_department_id) : undefined) ||
        (employee.department ? departmentHead.get(employee.department.trim().toLowerCase()) : undefined) ||
        null;
      return {
        ...employee,
        supervisor_name: supervisor || null,
        // Same rule as Leave: no separate head when it is the supervisor.
        head_of_department_name: head && supervisor && head.toLowerCase() === supervisor.toLowerCase() ? null : head,
      };
    });

    // Hydrate only already-authorized events; original audit snapshots stay immutable.
    const eventIds = visibleHistory.filter(event => ['Assigned', 'Returned'].includes(event.action)).map(event => event.id);
    const handovers = eventIds.length ? await prisma.it_asset_assignments.findMany({
      where: { OR: [{ assignment_event_id: { in: eventIds } }, { return_event_id: { in: eventIds } }] },
      select: { assignment_event_id: true, return_event_id: true, assign_note: true, return_note: true },
    }) : [];
    const notesByEvent = new Map<string, { assign_note?: string | null; return_note?: string | null }>();
    for (const handover of handovers) {
      if (handover.assignment_event_id) notesByEvent.set(handover.assignment_event_id, { assign_note: handover.assign_note });
      if (handover.return_event_id) notesByEvent.set(handover.return_event_id, { return_note: handover.return_note });
    }
    return {
      assetStatuses,
      categories: sharedCategories.items, categoryVersion: sharedCategories.version,
      branches,
      accessScope,
      assets: visibleAssets.map(withNumericPrice),
      movedOutAssets: visibleMovedOut.map(withNumericPrice),
      tickets,
      employees: employeesWithNames,
      history: visibleHistory.map(event => ({ ...event, assignment_record: notesByEvent.get(event.id) })),
    };
  }
}

export const itManagementDataService = new ItManagementDataService();
