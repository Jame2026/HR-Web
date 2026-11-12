import { z } from 'zod';

const nullableText = (max = 2000) => z.string().trim().max(max).nullable().optional();
const uuidOrNull = z.string().uuid().nullable().optional();

export const HiringRequestFields = {
  title: z.string().trim().min(1).max(200),
  department: z.string().trim().min(1).max(200),
  division: nullableText(200),
  company: nullableText(120),
  business_unit: nullableText(200),
  site: nullableText(200),
  branch_id: uuidOrNull,
  position_type: z.enum(['new', 'replacement']).optional(),
  replacement_for_id: uuidOrNull,
  replacement_for_name: nullableText(200),
  location: nullableText(300),
  target_joining_date: z.string().date().nullable().optional(),
  job_description: nullableText(20000),
  jd_summary: nullableText(10000),
  jd_responsibilities: nullableText(10000),
  jd_requirements: nullableText(10000),
  jd_qualifications: nullableText(10000),
  jd_reporting_line: nullableText(500),
  jd_template_id: uuidOrNull,
  hiring_manager_id: uuidOrNull,
  hiring_manager_name: nullableText(200),
  assigned_recruiter_id: uuidOrNull,
  assigned_recruiter_name: nullableText(200),
  headcount: z.number().int().min(1).max(1000).optional(),
  employment_type: z.string().trim().min(1).max(100).optional(),
  employee_level: nullableText(100),
  contract_type: nullableText(100),
  employee_type: nullableText(100),
  salary_min: z.number().min(0).max(1_000_000_000).nullable().optional(),
  salary_max: z.number().min(0).max(1_000_000_000).nullable().optional(),
  justification: nullableText(10000),
  urgency: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
};

export const CreateHiringRequestSchema = z.object(HiringRequestFields).strict().superRefine((value, ctx) => {
  if (value.salary_min != null && value.salary_max != null && value.salary_min > value.salary_max) {
    ctx.addIssue({ code: 'custom', path: ['salary_max'], message: 'Maximum salary must not be lower than minimum salary' });
  }
});

export const UpdateHiringRequestSchema = z.object(HiringRequestFields).partial().strict().superRefine((value, ctx) => {
  if (value.salary_min != null && value.salary_max != null && value.salary_min > value.salary_max) {
    ctx.addIssue({ code: 'custom', path: ['salary_max'], message: 'Maximum salary must not be lower than minimum salary' });
  }
});

export const HiringRequestListSchema = z.object({ branchId: z.string().uuid().optional() }).strict();
export const HiringRequestDecisionSchema = z.object({ action: z.enum(['approve', 'reject']), reason: z.string().trim().max(2000).optional() }).strict().superRefine((value, ctx) => {
  if (value.action === 'reject' && !value.reason?.trim()) ctx.addIssue({ code: 'custom', path: ['reason'], message: 'A rejection reason is required' });
});
export const HiringRequestAssignmentSchema = z.object({ employeeId: z.string().uuid().nullable() }).strict();
