import { z } from 'zod';

export const ContractListSchema = z.object({ candidateId: z.string().uuid().optional() }).strict();
export const CreateContractSchema = z.object({
  candidate_id: z.string().uuid(),
  job_posting_id: z.string().uuid().nullable().optional(),
  branch_id: z.string().uuid().nullable().optional(),
  offer_id: z.string().uuid().nullable().optional(),
  offer_reference: z.string().max(100).nullable().optional(),
  position_title: z.string().trim().min(1).max(200),
  department: z.string().trim().min(1).max(200),
  business_unit_name: z.string().trim().min(1).max(200),
  contract_type: z.enum(['probationary', 'fixed_term', 'permanent']),
  start_date: z.string().date(),
  end_date: z.string().date().nullable().optional(),
  probation_months: z.number().int().min(0).max(60),
  monthly_salary: z.number().min(0).max(1_000_000_000),
  currency: z.string().trim().min(1).max(10),
  work_schedule: z.string().max(500).nullable().optional(),
  work_location: z.string().max(500).nullable().optional(),
  contract_url: z.string().url().nullable().optional(),
}).strict();

export const UpdateContractSchema = z.object({
  position_title: z.string().trim().min(1).max(200).optional(),
  department: z.string().trim().min(1).max(200).optional(),
  business_unit_name: z.string().trim().min(1).max(200).optional(),
  contract_type: z.enum(['probationary', 'fixed_term', 'permanent']).optional(),
  start_date: z.string().date().optional(),
  end_date: z.string().date().nullable().optional(),
  probation_months: z.number().int().min(0).max(60).optional(),
  monthly_salary: z.number().min(0).max(1_000_000_000).optional(),
  currency: z.string().trim().min(1).max(10).optional(),
  work_schedule: z.string().max(500).nullable().optional(),
  work_location: z.string().max(500).nullable().optional(),
  contract_url: z.string().url().nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');

export const AdvanceContractSchema = z.object({
  stage: z.enum(['hr_director_approval', 'chairwoman_approval', 'issued', 'signed', 'completed']),
  notes: z.string().trim().max(2000).optional(),
  signed_contract_url: z.string().url().optional(),
}).strict();
