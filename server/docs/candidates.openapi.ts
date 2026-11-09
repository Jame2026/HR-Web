const uuid = { type: 'string', format: 'uuid' };
const idParameter = { name: 'id', in: 'path', required: true, schema: uuid };
const rating = { type: 'object', additionalProperties: false, required: ['rating'], properties: {
  rating: { type: 'integer', minimum: 0, maximum: 5, nullable: true },
} };
const document = { type: 'object', additionalProperties: false, required: ['name', 'url', 'size', 'type'], properties: {
  name: { type: 'string', minLength: 1, maxLength: 500 },
  url: { type: 'string', maxLength: 4000, description: 'HTTP(S) URL or site-relative path; protocol-relative URLs are refused.' },
  size: { type: 'integer', minimum: 0, maximum: 2147483647 },
  type: { type: 'string', maxLength: 255 },
} };
const text = { type: 'string', maxLength: 20000, nullable: true };
const list = { type: 'array', maxItems: 100, items: { type: 'string', minLength: 1, maxLength: 500 } };
const profileFields = {
  full_name: { type: 'string', minLength: 1, maxLength: 500 }, email: { type: 'string', format: 'email', maxLength: 320 },
  job_posting_id: uuid, phone: { type: 'string', maxLength: 100, nullable: true },
  location: text, education: text, work_experience: text, skills: list, languages: list,
  expected_salary: { type: 'number', minimum: 0, maximum: 9999999999.99, nullable: true },
  kh_name: { type: 'string', maxLength: 500, nullable: true }, gender: { type: 'string', maxLength: 100, nullable: true },
  date_of_birth: { type: 'string', format: 'date', nullable: true }, marital_status: { type: 'string', maxLength: 100, nullable: true },
  national_id_number: { type: 'string', maxLength: 200, nullable: true }, code_bu: { type: 'string', maxLength: 200, nullable: true },
  bu_full_name: { type: 'string', maxLength: 500, nullable: true }, handle_bu: { type: 'string', maxLength: 200, nullable: true },
  division: { type: 'string', maxLength: 500, nullable: true }, department: { type: 'string', maxLength: 500, nullable: true },
  position: { type: 'string', maxLength: 500, nullable: true }, site: { type: 'string', maxLength: 500, nullable: true },
  working_location: { type: 'string', maxLength: 500, nullable: true }, working_hour: { type: 'string', maxLength: 200, nullable: true },
  total_working_days: { type: 'string', maxLength: 200, nullable: true }, employment_type: { type: 'string', maxLength: 200, nullable: true },
  start_date: { type: 'string', format: 'date', nullable: true }, line_manager: { type: 'string', maxLength: 500, nullable: true },
  contract_type: { type: 'string', maxLength: 200, nullable: true }, fdc_end_date: { type: 'string', format: 'date', nullable: true },
  hiring_status: { type: 'string', maxLength: 200, nullable: true },
  basic_salary: { type: 'number', minimum: 0, maximum: 9999999999.99, nullable: true },
  tax_method: { type: 'string', maxLength: 200, nullable: true }, allowance: text,
  bank_account_number: { type: 'string', maxLength: 200, nullable: true }, nssf_number: { type: 'string', maxLength: 200, nullable: true },
  current_address: text, emergency_contact_name: { type: 'string', maxLength: 500, nullable: true },
  emergency_phone_number: { type: 'string', maxLength: 100, nullable: true },
  notice_period: text, assigned_recruiter_id: { ...uuid, nullable: true }, tags: list,
  source: { type: 'string', maxLength: 200, nullable: true }, notes: text,
  documents: { type: 'array', maxItems: 200, items: { type: 'object', additionalProperties: true } },
};
const createProfile = { type: 'object', additionalProperties: false, required: ['full_name', 'email', 'job_posting_id'], properties: profileFields };
const patchProfile = { type: 'object', additionalProperties: false, minProperties: 1, properties: profileFields };
function operation(summary: string, parameters: object[], body?: object, created = false) {
  return {
    tags: ['Recruitment'], summary, security: [{ bearerAuth: [] }], parameters,
    ...(body ? { requestBody: { required: true, content: { 'application/json': { schema: body } } } } : {}),
    responses: {
      [created ? '201' : '200']: { description: 'Candidate operation completed' },
      ...(created ? { '200': { description: 'Previously created candidate returned on an idempotent retry' } } : {}),
      '409': { description: 'Idempotency conflict or unsupported job change' },
      '400': { description: 'Invalid input' }, '401': { description: 'Authentication required' },
      '403': { description: 'Recruitment or branch access denied' }, '404': { description: 'Candidate not found in caller scope' },
    },
  };
}

export const candidateOpenApiPaths = {
  '/recruitment/candidates/search': {
    get: operation('Search candidates in the caller’s recruitment scope', [
      { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 1, maxLength: 200 } },
    ]),
  },
  '/recruitment/hiring-modal-data': {
    get: operation('Get branches, work locations, employees, and role assignments for the hiring modal', [{ name: 'branchId', in: 'query', schema: uuid }]),
  },
  '/recruitment/jobs': {
    get: operation('List job postings in recruitment scope', [
      { name: 'branchId', in: 'query', schema: uuid, description: 'Optional branch filter; caller permissions still apply.' },
      { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'closed'] } },
    ]),
    post: operation('Create a job posting idempotently', [{ name: 'Idempotency-Key', in: 'header', required: true, schema: uuid }], {
      type: 'object', additionalProperties: false, required: ['title'], properties: {
        title: { type: 'string', minLength: 1, maxLength: 500 }, department: { type: 'string', maxLength: 500, nullable: true },
        branch_id: { ...uuid, nullable: true }, description: text, location: { type: 'string', maxLength: 500, nullable: true },
        salary_min: { type: 'number', minimum: 0, maximum: 9999999999.99, nullable: true },
        salary_max: { type: 'number', minimum: 0, maximum: 9999999999.99, nullable: true },
        type: { type: 'string', maxLength: 100, nullable: true }, closing_date: { type: 'string', format: 'date', nullable: true },
      },
    }, true),
  },
  '/recruitment/jobs/{id}': {
    patch: operation('Update an in-scope job posting', [idParameter], {
      type: 'object', additionalProperties: false, minProperties: 1, properties: {
        title: { type: 'string', minLength: 1, maxLength: 500 }, department: { type: 'string', maxLength: 500, nullable: true },
        branch_id: { ...uuid, nullable: true }, description: text, location: { type: 'string', maxLength: 500, nullable: true },
        salary_min: { type: 'number', minimum: 0, maximum: 9999999999.99, nullable: true },
        salary_max: { type: 'number', minimum: 0, maximum: 9999999999.99, nullable: true },
        type: { type: 'string', maxLength: 100, nullable: true }, closing_date: { type: 'string', format: 'date', nullable: true },
      },
    }),
    delete: operation('Soft-delete an in-scope job posting', [idParameter]),
  },
  '/recruitment/jobs/{id}/status': {
    patch: operation('Change an in-scope job posting status', [idParameter], {
      type: 'object', additionalProperties: false, required: ['status'],
      properties: { status: { type: 'string', enum: ['active', 'closed'] } },
    }),
  },
  '/recruitment/candidates': {
    post: operation('Register a candidate and initial application atomically', [{ name: 'Idempotency-Key', in: 'header', required: true, schema: uuid, description: 'Reuse the same UUID for retries of the same registration.' }], createProfile, true),
    get: operation('List candidates in recruitment scope', [
      { name: 'branchId', in: 'query', schema: uuid, description: 'Optional job branch filter; server permissions still apply.' },
      { name: 'includeDeleted', in: 'query', schema: { type: 'boolean', default: false }, description: 'Include soft-deleted candidates within the caller hiring scope.' },
    ]),
  },
  '/recruitment/candidates/{id}': {
    get: operation('Get a candidate in recruitment scope', [idParameter]),
    delete: operation('Soft-delete a candidate', [idParameter]),
  },
  '/recruitment/candidates/documents/for-employee': {
    get: operation('Get recruitment documents for an employee in the caller’s recruitment scope', [
      { name: 'candidateId', in: 'query', schema: uuid, description: 'Candidate UUID, when linked directly to the employee.' },
      { name: 'email', in: 'query', schema: { type: 'string', format: 'email' }, description: 'Employee email fallback when no candidate UUID is linked.' },
    ]),
  },
  '/recruitment/candidates/{id}/profile': {
    patch: operation('Update candidate profile fields; job and approval stage changes use dedicated workflows', [idParameter], patchProfile),
  },
  '/recruitment/candidates/{id}/stage': {
    patch: operation('Move a candidate to a recruitment stage and synchronize their application stage', [idParameter], {
      type: 'object', additionalProperties: false, required: ['stage'], properties: { stage: { type: 'string', minLength: 1, maxLength: 80 } },
    }),
  },
  '/recruitment/candidates/{id}/interviews': {
    get: operation('List interviews for a candidate in the caller branch scope', [idParameter]),
    post: operation('Schedule a candidate interview', [idParameter], { type: 'object', additionalProperties: false, required: ['interviewer_id', 'scheduled_at', 'duration_minutes', 'type', 'notes'], properties: { interviewer_id: { ...uuid, nullable: true }, scheduled_at: { type: 'string', format: 'date-time' }, duration_minutes: { type: 'integer', minimum: 1, maximum: 1440 }, type: { type: 'string', enum: ['video', 'in-person', 'phone'] }, notes: { type: 'string', nullable: true } } }, true),
  },
  '/recruitment/candidates/{id}/evaluations': {
    post: operation('Save a stage evaluation and append candidate evidence atomically', [idParameter], { type: 'object', additionalProperties: false, required: ['interviewerId', 'date', 'score', 'feedback', 'notes'], properties: { interviewId: uuid, interviewerId: { ...uuid, nullable: true }, date: { type: 'string', format: 'date-time' }, score: { type: 'number', minimum: 0, maximum: 5 }, feedback: { type: 'string' }, notes: { type: 'string', maxLength: 4000 }, documents: { type: 'array', maxItems: 200, items: { type: 'object', additionalProperties: true } }, evidence: { type: 'object', additionalProperties: true } } }),
  },
  '/recruitment/interviews/{id}/feedback': {
    patch: operation('Submit interview scorecard feedback', [idParameter], { type: 'object', additionalProperties: false, required: ['score', 'feedback'], properties: { score: { type: 'number', minimum: 0, maximum: 5 }, feedback: { type: 'string', nullable: true } } }),
  },
  '/recruitment/interviews/{id}': {
    patch: operation('Update a scheduled candidate interview', [idParameter], { type: 'object', additionalProperties: false, required: ['candidate_id', 'interviewer_id', 'scheduled_at', 'duration_minutes', 'type', 'notes'], properties: { candidate_id: uuid, interviewer_id: { ...uuid, nullable: true }, scheduled_at: { type: 'string', format: 'date-time' }, duration_minutes: { type: 'integer', minimum: 1, maximum: 1440 }, type: { type: 'string', enum: ['video', 'in-person', 'phone'] }, notes: { type: 'string', nullable: true } } }),
    delete: operation('Cancel and soft-delete a candidate interview', [idParameter]),
  },
  '/recruitment/candidates/{id}/rating': {
    patch: operation('Rate a candidate', [idParameter], rating),
  },
  '/recruitment/candidates/{id}/applications': {
    get: operation('List a candidate’s applications in caller scope', [idParameter]),
    post: operation('Add a candidate to an active job pipeline', [idParameter], {
      type: 'object', additionalProperties: false, required: ['job_posting_id'], properties: {
        job_posting_id: uuid, source: { type: 'string', maxLength: 200, nullable: true }, notes: text,
      },
    }, true),
  },
  '/recruitment/candidates/{id}/resume': {
    patch: operation('Update the candidate primary resume reference', [idParameter], {
      type: 'object', additionalProperties: false, required: ['resume_url', 'resume_name'], properties: {
        resume_url: { type: 'string', maxLength: 4000 },
        resume_name: { type: 'string', minLength: 1, maxLength: 500 },
      },
    }),
  },
  '/recruitment/candidates/{id}/documents': {
    post: operation('Append a document without losing concurrent uploads', [idParameter], document, true),
    patch: operation('Replace candidate document metadata and optional primary resume fields', [idParameter], { type: 'object', additionalProperties: false, required: ['documents'], properties: { documents: { type: 'array', maxItems: 200, items: { type: 'object', additionalProperties: true } }, resume_url: { type: 'string', maxLength: 4000, nullable: true }, resume_name: { type: 'string', maxLength: 500, nullable: true } } }),
  },
};
