import { z } from 'zod';

const allowanceSchema = z.array(z.object({ name: z.string().trim().min(1).max(200), amount: z.number().min(0).max(1_000_000_000) })).max(100);

export const CreateOfferSchema = z.object({
  candidate_id: z.uuid(),
  hiring_request_id: z.uuid().nullable().optional(),
  job_posting_id: z.uuid().nullable().optional(),
  base_salary: z.number().min(0).max(1_000_000_000),
  probation_salary: z.number().min(0).max(1_000_000_000).nullable().optional(),
  probation_months: z.number().int().min(0).max(60).optional(),
  target_start_date: z.iso.date(),
  allowances: allowanceSchema.optional(),
  benefits_summary: z.string().max(10000).nullable().optional(),
  special_terms: z.string().max(10000).nullable().optional(),
  proposal_notes: z.string().max(5000).nullable().optional(),
  employment_type: z.string().trim().min(1).max(100).optional(),
  working_days: z.string().max(200).nullable().optional(),
  working_time: z.string().max(200).nullable().optional(),
  reporting_to: z.string().max(200).nullable().optional(),
}).strict();

export const UpdateOfferSchema = z.object({
  base_salary: z.number().min(0).max(1_000_000_000).optional(),
  probation_salary: z.number().min(0).max(1_000_000_000).nullable().optional(),
  probation_months: z.number().int().min(0).max(60).optional(),
  target_start_date: z.iso.date().optional(),
  allowances: allowanceSchema.optional(),
  benefits_summary: z.string().max(10000).nullable().optional(),
  special_terms: z.string().max(10000).nullable().optional(),
  proposal_notes: z.string().max(5000).nullable().optional(),
  salary_approval_notes: z.string().max(5000).nullable().optional(),
  hr_review_notes: z.string().max(5000).nullable().optional(),
  management_approval_notes: z.string().max(5000).nullable().optional(),
  job_title: z.string().trim().min(1).max(200).optional(),
  department: z.string().trim().min(1).max(200).optional(),
  division: z.string().max(200).nullable().optional(),
  business_unit: z.string().max(200).nullable().optional(),
  reporting_to: z.string().max(200).nullable().optional(),
  employment_type: z.string().trim().min(1).max(100).optional(),
  working_days: z.string().max(200).nullable().optional(),
  working_time: z.string().max(200).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');

export const OfferDecisionSchema = z.object({
  action: z.enum(['approve', 'issue', 'accept', 'reject']),
  notes: z.string().trim().max(2000).optional(),
  rejectionReason: z.string().trim().max(2000).optional(),
  expiryDate: z.iso.date().optional(),
  signedDoc: z.object({ name: z.string().max(300), url: z.url(), size: z.number().int().min(0).optional(), type: z.string().max(200).optional() }).strict().optional(),
}).strict().superRefine((value, ctx) => {
  if (value.action === 'reject' && !value.rejectionReason?.trim()) ctx.addIssue({ code: 'custom', path: ['rejectionReason'], message: 'A rejection reason is required' });
});

export const OfferListSchema = z.object({
  candidateId: z.uuid().optional(),
  offerNumber: z.string().trim().min(1).max(100).optional(),
}).strict();
