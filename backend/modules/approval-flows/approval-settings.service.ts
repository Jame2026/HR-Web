import type { approval_flows } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { flowSchema, moduleLabels, moduleSchema, requestStartModules } from './approval-policy.js';
import { getApprovalModuleStore, loadDatabaseAcceptedModules } from './approval-module-settings.js';

/** Ids of every employee chosen as a "Specific Employee" reviewer in any flow. */
function collectEmployeeReviewerIds(flows: approval_flows[]) {
  const reviewerIds = new Set<string>();
  for (const flow of flows) {
    const steps = flowSchema.shape.steps.safeParse(flow.steps);
    if (!steps.success) continue;
    for (const step of steps.data) {
      for (const reviewer of step.reviewers) {
        if (reviewer.type === 'employee') reviewerIds.add(reviewer.target);
      }
    }
  }
  return reviewerIds;
}

/** Display names of active employees by id ("Last First" when no display name is set). */
async function loadEmployeeNames(employeeIds: Set<string>) {
  if (!employeeIds.size) return {};
  const employees = await prisma.employees.findMany({
    where: { id: { in: [...employeeIds] }, deleted_at: null, status: 'active' },
    select: { id: true, first_name: true, last_name: true, display_name: true },
  });
  return Object.fromEntries(employees.map(employee => [
    employee.id, employee.display_name || [employee.last_name, employee.first_name].filter(Boolean).join(' '),
  ]));
}

/**
 * Everything the Approval Flows page needs: flows, assignments, roles, connected modules,
 * module choices for Create Module, and the names of employees used as reviewers.
 */
export async function loadApprovalSettings() {
  const [flows, assignments, roles, savedModules, readyModules] = await Promise.all([
    prisma.approval_flows.findMany({ orderBy: { name: 'asc' } }),
    prisma.approval_flow_assignments.findMany({ orderBy: [{ module: 'asc' }, { priority: 'asc' }] }),
    prisma.app_roles.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    getApprovalModuleStore(prisma).then(store => store.list()),
    loadDatabaseAcceptedModules(prisma),
  ]);
  const employeeNames = await loadEmployeeNames(collectEmployeeReviewerIds(flows));
  const approvalModules = savedModules.map(({ code, name }) => {
    const registered = moduleSchema.safeParse(code);
    const ready = registered.success && readyModules.has(registered.data);
    return { code, name, connected: ready && requestStartModules.has(code), needsDatabaseUpdate: registered.success && !ready };
  });
  const modules = Object.fromEntries(approvalModules.filter(module => module.connected).map(module => [module.code, module.name]));
  const moduleChoices = moduleSchema.options.map(code => ({ code, name: moduleLabels[code], needsDatabaseUpdate: !readyModules.has(code) }));
  return {
    flows, assignments, roles: roles.map(role => ({ ...role, id: String(role.id) })),
    modules, approvalModules, moduleChoices, employeeNames,
  };
}
