import { expect, test } from '@jest/globals';
import { candidateProfileData, candidateProfileSchema } from '../validators/candidate.validator.js';
import { CreateContractSchema } from '../validators/employment-contract.validator.js';
import { CreateHiringRequestSchema } from '../validators/hiring-request.validator.js';
import { CreateOfferSchema } from '../validators/offer-letter.validator.js';

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

test('candidate validation trims email and preserves optional date semantics', () => {
  const candidate = candidateProfileSchema.parse({ full_name: 'Candidate', email: ' person@example.com ', job_posting_id: id });
  expect(candidate.email).toBe('person@example.com');
  expect(candidateProfileData({ date_of_birth: null, start_date: '2026-11-13' })).toMatchObject({
    date_of_birth: null, start_date: new Date('2026-11-13T00:00:00.000Z'), fdc_end_date: undefined,
  });
});

test('recruitment schemas retain UUID, date, and URL validation', () => {
  const contract = { candidate_id: id, position_title: 'Role', department: 'HR', business_unit_name: 'HQ', contract_type: 'permanent', start_date: '2026-11-13', probation_months: 0, monthly_salary: 100, currency: 'USD', contract_url: 'https://example.com/contract' };
  expect(CreateContractSchema.safeParse(contract).success).toBe(true);
  expect(CreateContractSchema.safeParse({ ...contract, contract_url: 'invalid' }).success).toBe(false);
  expect(CreateHiringRequestSchema.safeParse({ title: 'Role', department: 'HR', branch_id: 'invalid' }).success).toBe(false);
  expect(CreateOfferSchema.safeParse({ candidate_id: id, base_salary: 100, target_start_date: '2026-02-30' }).success).toBe(false);
});
