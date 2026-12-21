import { jsonRouteHandler } from '../middleware/approval-flow.middleware.js';
import { assignmentSchema, flowSchema } from '../policies/approval-policy.js';
import {
  accessChangeSchema, assignmentBatchSchema, employeeSearchSchema, idSchema, moduleBatchSchema, moduleCode,
  moduleRegistrationSchema, moduleRenameSchema, stepUpdateSchema,
} from '../validators/approval-flow.validator.js';
import { changeRequestAccess, listRequestAccess, userRequestModules } from '../services/request-access.js';
import { loadApprovalSettings } from '../services/approval-settings.service.js';
import * as config from '../services/approval-config.service.js';
import * as repository from '../repositories/approval-config.repository.js';

export const settings = jsonRouteHandler(() => loadApprovalSettings());
export const myAccess = jsonRouteHandler(req => userRequestModules(req.user!.employeeId));
export const listAccess = jsonRouteHandler(() => listRequestAccess());

export const updateAccess = jsonRouteHandler(async req => {
  await changeRequestAccess(accessChangeSchema.parse(req.body), req.user!.id);
  return listRequestAccess();
});

export const registerModule = jsonRouteHandler(async req => {
  const [module] = await config.registerApprovalModules([moduleRegistrationSchema.parse(req.body)], req.user!.id);
  return module;
});

export const registerModules = jsonRouteHandler(req =>
  config.registerApprovalModules(moduleBatchSchema.parse(req.body), req.user!.id));

export const renameModule = jsonRouteHandler(req =>
  config.renameModule(moduleCode.parse(req.params.code), moduleRenameSchema.parse(req.body).name, req.user!.id));

export const removeModule = jsonRouteHandler(req => config.removeModule(moduleCode.parse(req.params.code), req.user!.id));

export const employees = jsonRouteHandler(req => repository.searchEmployees(employeeSearchSchema.parse(req.query.search)));

export const createFlow = jsonRouteHandler(req => repository.createFlow(flowSchema.parse(req.body), req.user!.id));

export const updateFlow = jsonRouteHandler(req =>
  repository.updateFlow(idSchema.parse(req.params.id), flowSchema.parse(req.body), req.user!.id));

export const updateSteps = jsonRouteHandler(req =>
  repository.updateSteps(idSchema.parse(req.params.id), stepUpdateSchema.parse(req.body), req.user!.id));

export const deleteFlow = jsonRouteHandler(req => repository.deleteFlow(idSchema.parse(req.params.id), req.user!.id));

export const createAssignment = jsonRouteHandler(req => {
  const { module, ...fields } = assignmentSchema.parse(req.body);
  return config.saveApprovalAssignments(fields, [module], req.user!.id);
});

export const createAssignments = jsonRouteHandler(req => {
  const { modules, fields } = assignmentBatchSchema.parse(req.body);
  return config.saveApprovalAssignments(fields, modules, req.user!.id);
});

export const updateAssignment = jsonRouteHandler(req => {
  const { module, ...fields } = assignmentSchema.parse(req.body);
  return config.saveApprovalAssignments(fields, [module], req.user!.id, idSchema.parse(req.params.id));
});

export const deleteAssignment = jsonRouteHandler(req => repository.deleteAssignment(idSchema.parse(req.params.id), req.user!.id));
