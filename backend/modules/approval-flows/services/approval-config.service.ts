import { prisma } from '../../../config/database.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { moduleLabels, moduleSchema, requestStartModules, type ApprovalModule } from '../policies/approval-policy.js';
import { getApprovalModuleStore, loadDatabaseAcceptedModules } from '../repositories/approval-module-settings.js';
import { recordConfigAudit, runWithModuleLocks } from '../repositories/approval-config.repository.js';
import type { AssignmentFields, ModuleRegistration } from '../validators/approval-flow.validator.js';

export async function registerApprovalModules(modules: ModuleRegistration[], actorId: string) {
  const codes = modules.map(module => module.code);
  return runWithModuleLocks(codes, async tx => {
    const store = await getApprovalModuleStore(tx);
    const registered = (await store.list()).find(module => codes.some(code => code === module.code));
    if (registered) throw new ConflictError(`Module ${registered.code} is already connected`);
    for (const { code, name } of modules) {
      await store.save(code, name, true);
    }
    await recordConfigAudit(tx, actorId, 'created', 'approval_module', null, 'Approval modules registered', {
      codes,
    });
    const readyModules = await loadDatabaseAcceptedModules(tx);
    return modules.map(module => ({ ...module, connected: readyModules.has(module.code) }));
  });
}

export async function renameModule(code: string, name: string, actorId: string) {
  await runWithModuleLocks([code], async tx => {
    const store = await getApprovalModuleStore(tx);
    if (!(await store.list()).some(module => module.code === code)) throw new NotFoundError('Approval configuration not found');
    await store.save(code, name, true);
    await recordConfigAudit(tx, actorId, 'updated', 'approval_module', null, 'Approval module renamed', {
      code, name,
    });
  });
  const module = moduleSchema.safeParse(code);
  return { code, name, connected: module.success && (await loadDatabaseAcceptedModules(prisma)).has(module.data) };
}

export async function removeModule(code: string, actorId: string) {
  await runWithModuleLocks([code], async tx => {
    const store = await getApprovalModuleStore(tx);
    const module = (await store.list()).find(entry => entry.code === code);
    if (!module) throw new NotFoundError('Approval configuration not found');
    await store.save(code, module.name, false);
    await tx.approval_flow_assignments.updateMany({
      where: { module: code, is_active: true }, data: { is_active: false },
    });
    await recordConfigAudit(tx, actorId, 'deleted', 'approval_module', null, 'Approval module removed', {
      code, name: module.name,
    });
  });
  return { code };
}

export async function saveApprovalAssignments(fields: AssignmentFields, modules: ApprovalModule[], actorId: string, id?: string) {
  return runWithModuleLocks(modules, async tx => {
    const store = await getApprovalModuleStore(tx);
    const registered = new Set((await store.list()).map(module => module.code));
    if (!modules.every(module => registered.has(module))) throw new ValidationError('Add each selected module before assigning an approval flow');
    const readyModules = await loadDatabaseAcceptedModules(tx);
    if (!modules.every(module => readyModules.has(module))) throw new ConflictError('A database update is required before assigning the selected modules');
    const unused = modules.find(module => !requestStartModules.has(module));
    if (fields.is_active && unused) throw new ValidationError(`${moduleLabels[unused]} does not use Global Approval yet`);
    const flow = await tx.approval_flows.findUnique({ where: { id: fields.flow_id } });
    if (!flow) throw new NotFoundError('Approval flow not found');
    if (fields.is_active && !flow.is_active) throw new ValidationError('Activate this flow before assigning it');
    if (modules.length === 1) {
      const data = { ...fields, module: modules[0] };
      const saved = id ? await tx.approval_flow_assignments.update({ where: { id }, data }) : await tx.approval_flow_assignments.create({ data });
      await recordConfigAudit(tx, actorId, id ? 'updated' : 'created', 'approval_flow_assignment', saved.id, id ? 'Approval flow assignment updated' : 'Approval flow assignment created', {
        module: modules[0], flow_id: fields.flow_id, priority: fields.priority, is_active: fields.is_active,
      });
      return saved;
    }
    const conflict = await tx.approval_flow_assignments.findFirst({
      where: { module: { in: modules }, priority: fields.priority }, select: { module: true },
    });
    if (conflict) throw new ConflictError(`Order ${fields.priority} is already in use for ${moduleLabels[moduleSchema.parse(conflict.module)]}`);
    const saved = await tx.approval_flow_assignments.createMany({ data: modules.map(module => ({ ...fields, module })) });
    await recordConfigAudit(tx, actorId, 'created', 'approval_flow_assignment', null, 'Approval flow assignments created', {
      modules, flow_id: fields.flow_id, priority: fields.priority, is_active: fields.is_active,
    });
    return saved;
  });
}
