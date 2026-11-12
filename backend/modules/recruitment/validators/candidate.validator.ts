import { Prisma } from '@prisma/client';
import { z } from 'zod';

const uuid = z.string().uuid();
const optionalText = z.string().trim().max(20000).nullable().optional();
const stringList = z.array(z.string().trim().min(1).max(500)).max(100).optional();
export const candidateProfileSchema = z.object({
  full_name: z.string().trim().min(1).max(500), email: z.string().trim().email().max(320), job_posting_id: uuid,
  phone: z.string().trim().max(100).nullable().optional(), location: optionalText, education: optionalText, work_experience: optionalText,
  skills: stringList, languages: stringList, expected_salary: z.number().min(0).max(9999999999.99).nullable().optional(),
  kh_name: z.string().trim().max(500).nullable().optional(), gender: z.string().trim().max(100).nullable().optional(), date_of_birth: z.iso.date().nullable().optional(),
  marital_status: z.string().trim().max(100).nullable().optional(), national_id_number: z.string().trim().max(200).nullable().optional(),
  code_bu: z.string().trim().max(200).nullable().optional(), bu_full_name: z.string().trim().max(500).nullable().optional(),
  handle_bu: z.string().trim().max(200).nullable().optional(), division: z.string().trim().max(500).nullable().optional(),
  department: z.string().trim().max(500).nullable().optional(), position: z.string().trim().max(500).nullable().optional(),
  site: z.string().trim().max(500).nullable().optional(), working_location: z.string().trim().max(500).nullable().optional(),
  working_hour: z.string().trim().max(200).nullable().optional(), total_working_days: z.string().trim().max(200).nullable().optional(),
  employment_type: z.string().trim().max(200).nullable().optional(), start_date: z.iso.date().nullable().optional(),
  line_manager: z.string().trim().max(500).nullable().optional(), contract_type: z.string().trim().max(200).nullable().optional(),
  fdc_end_date: z.iso.date().nullable().optional(), hiring_status: z.string().trim().max(200).nullable().optional(),
  basic_salary: z.number().min(0).max(9999999999.99).nullable().optional(), tax_method: z.string().trim().max(200).nullable().optional(),
  allowance: optionalText, bank_account_number: z.string().trim().max(200).nullable().optional(), nssf_number: z.string().trim().max(200).nullable().optional(),
  current_address: optionalText, emergency_contact_name: z.string().trim().max(500).nullable().optional(),
  emergency_phone_number: z.string().trim().max(100).nullable().optional(), notice_period: optionalText,
  assigned_recruiter_id: uuid.nullable().optional(), resume_url: z.string().max(4000).nullable().optional(),
  resume_name: z.string().max(500).nullable().optional(), documents: z.array(z.record(z.string(), z.unknown())).max(200).optional(),
  tags: stringList, source: z.string().trim().max(200).nullable().optional(), notes: optionalText,
}).strict();
export const candidateProfilePatchSchema = candidateProfileSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a profile field to update');
export const candidateRatingSchema = z.object({ rating: z.number().int().min(0).max(5).nullable() }).strict();
export const candidateApplicationSchema = z.object({ job_posting_id: uuid, source: z.string().trim().max(200).nullable().optional(), notes: z.string().trim().max(20000).nullable().optional() }).strict();
export const candidateAttachmentSchema = z.object({
  name: z.string().trim().min(1).max(500),
  url: z.string().max(4000).refine((value) => /^\/(?!\/)/.test(value) || (/^https?:\/\//i.test(value) && z.string().url().safeParse(value).success), 'Use an HTTP URL or site path'),
  size: z.number().int().min(0).max(2147483647), type: z.string().max(255),
}).strict();
export type CandidateProfileInput = z.infer<typeof candidateProfilePatchSchema>;
export function candidateProfileData(input: CandidateProfileInput): Prisma.candidatesUncheckedUpdateManyInput {
  return {
    full_name: input.full_name, email: input.email, phone: input.phone, location: input.location, education: input.education,
    work_experience: input.work_experience, skills: input.skills, languages: input.languages, expected_salary: input.expected_salary,
    kh_name: input.kh_name, gender: input.gender,
    date_of_birth: input.date_of_birth === undefined ? undefined : input.date_of_birth ? new Date(`${input.date_of_birth}T00:00:00.000Z`) : null,
    marital_status: input.marital_status, national_id_number: input.national_id_number, code_bu: input.code_bu,
    bu_full_name: input.bu_full_name, handle_bu: input.handle_bu, division: input.division, department: input.department,
    position: input.position, site: input.site, working_location: input.working_location, working_hour: input.working_hour,
    total_working_days: input.total_working_days, employment_type: input.employment_type,
    start_date: input.start_date === undefined ? undefined : input.start_date ? new Date(`${input.start_date}T00:00:00.000Z`) : null,
    line_manager: input.line_manager, contract_type: input.contract_type,
    fdc_end_date: input.fdc_end_date === undefined ? undefined : input.fdc_end_date ? new Date(`${input.fdc_end_date}T00:00:00.000Z`) : null,
    hiring_status: input.hiring_status, basic_salary: input.basic_salary, tax_method: input.tax_method, allowance: input.allowance,
    bank_account_number: input.bank_account_number, nssf_number: input.nssf_number, current_address: input.current_address,
    emergency_contact_name: input.emergency_contact_name, emergency_phone_number: input.emergency_phone_number,
    notice_period: input.notice_period, assigned_recruiter_id: input.assigned_recruiter_id, tags: input.tags, source: input.source,
    notes: input.notes, resume_url: input.resume_url, resume_name: input.resume_name,
    documents: input.documents as Prisma.InputJsonValue | undefined,
  };
}
