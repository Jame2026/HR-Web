import { z } from 'zod';
import { assignmentSchema, flowSchema, moduleSchema } from '../policies/approval-policy.js';

export const idSchema = z.uuid();
export const employeeSearchSchema = z.string().max(120).default('');
export const moduleCode = z.string().trim().max(60).regex(/^[a-z][a-z0-9_]*$/);
const moduleName = z.string().trim().min(1).max(120);
export const moduleRegistrationSchema = z.object({ code: moduleSchema, name: moduleName }).strict();
export const moduleRenameSchema = z.object({ name: moduleName }).strict();
export const moduleBatchSchema = z.array(moduleRegistrationSchema).min(2).max(moduleSchema.options.length)
  .refine(items => new Set(items.map(item => item.code)).size === items.length, 'Each module can only be selected once');

export const stepUpdateSchema = z.object({
  steps: flowSchema.shape.steps,
  expectedSteps: z.array(z.json()),
}).strict();

export const assignmentBatchSchema = z.object({
  modules: z.array(moduleSchema).min(2).max(moduleSchema.options.length)
    .refine(codes => new Set(codes).size === codes.length, 'Each module can only be selected once'),
  fields: assignmentSchema.omit({ module: true }),
}).strict();

export const previewQuerySchema = z.object({ module: moduleSchema, employeeId: z.uuid(), leaveDays: z.coerce.number().nonnegative().optional() });
export const decisionBodySchema = z.object({
  action: z.enum(['approve', 'reject', 'cancel']), remark: z.string().trim().min(1).max(2000), version: z.number().int().nonnegative(),
}).strict();

export const requestAccessTypes = ['leave', 'mission', 'overtime', 'time_request', 'asset_purchase', 'asset_repair'] as const;
export const requestAccessTypeSchema = z.enum(requestAccessTypes);
export type RequestAccessType = typeof requestAccessTypes[number];
export const accessChangeSchema = z.object({
  employeeId: z.uuid(),
  role: z.enum(['viewer', 'cc']),
  modules: z.array(requestAccessTypeSchema).min(1).max(requestAccessTypes.length),
  enabled: z.boolean(),
}).strict();

export type ModuleRegistration = z.infer<typeof moduleRegistrationSchema>;
export type AssignmentFields = z.infer<typeof assignmentBatchSchema>['fields'];
export type StepUpdate = z.infer<typeof stepUpdateSchema>;
export type FlowInput = z.infer<typeof flowSchema>;
export type PreviewQuery = z.infer<typeof previewQuerySchema>;
export type DecisionInput = z.infer<typeof decisionBodySchema>;
export type AccessChangeInput = z.infer<typeof accessChangeSchema>;
