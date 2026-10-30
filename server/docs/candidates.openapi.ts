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
function operation(summary: string, parameters: object[], body?: object, created = false) {
  return {
    tags: ['Recruitment'], summary, security: [{ bearerAuth: [] }], parameters,
    ...(body ? { requestBody: { required: true, content: { 'application/json': { schema: body } } } } : {}),
    responses: {
      [created ? '201' : '200']: { description: 'Candidate operation completed' },
      '400': { description: 'Invalid input' }, '401': { description: 'Authentication required' },
      '403': { description: 'Recruitment or branch access denied' }, '404': { description: 'Candidate not found in caller scope' },
    },
  };
}

export const candidateOpenApiPaths = {
  '/recruitment/candidates': {
    get: operation('List candidates in recruitment scope', [{ name: 'branchId', in: 'query', schema: uuid, description: 'Optional job branch filter; server permissions still apply.' }]),
  },
  '/recruitment/candidates/{id}': {
    get: operation('Get a candidate in recruitment scope', [idParameter]),
    delete: operation('Soft-delete a candidate', [idParameter]),
  },
  '/recruitment/candidates/{id}/rating': {
    patch: operation('Rate a candidate', [idParameter], rating),
  },
  '/recruitment/candidates/{id}/documents': {
    post: operation('Append a document without losing concurrent uploads', [idParameter], document, true),
  },
};
