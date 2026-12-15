import { routes as coreRoutes } from './openapi-core-routes.js';
import { routes as featureRoutes } from './openapi-feature-routes.js';
import { requestSchemas } from './openapi-request-schemas.js';
import { queryParameters } from './openapi-query-parameters.js';
import { approvalFlowErrorResponses, approvalFlowRoutes } from './openapi-approval-flows.js';

const routes = [...coreRoutes, ...featureRoutes, ...approvalFlowRoutes];

function addMissingOperations(existing: Record<string, unknown>) {
  const paths: Record<string, Record<string, unknown>> = { ...existing } as Record<string, Record<string, unknown>>;
  const includeDeletedListPaths = new Set([
    '/onboarding/requests', '/onboarding/documents', '/onboarding/checklist-tasks',
    '/payroll/records', '/finance/expenses', '/work-logs', '/hr/movements',
    '/hr/training/courses', '/hr/training/enrollments', '/hr/disciplinary/records',
  ]);
  for (const route of routes) {
    const current = paths[route.path] || {};
    if (current[route.method]) continue;
    const parameters: Array<Record<string, unknown>> = [...route.path.matchAll(/\{([^}]+)\}/g)].map((match) => ({
      name: match[1], in: 'path', required: true,
      ...(match[1] === 'bookingId' && route.path.includes('/meeting-rooms/bookings/') ? { description: 'Booking UUID returned as id by GET /hr/meeting-rooms/bookings; do not use the room UUID.' } : {}),
      schema: { type: 'string' },
    }));
    const key = `${route.method} ${route.path}`;
    parameters.push(...(queryParameters[key] || []));
    if (route.method === 'get' && includeDeletedListPaths.has(route.path)) {
      parameters.push({ name: 'includeDeleted', in: 'query', description: 'Include soft-deleted records within the caller’s authorized module and branch scope.', schema: { type: 'boolean', default: false } });
    }
    const schema = requestSchemas[key];
    paths[route.path] = {
      ...current,
      [route.method]: {
        tags: [route.tag], summary: route.summary, ...(route.description ? { description: route.description } : {}),
        ...(route.public ? {} : { security: [{ bearerAuth: [] }] }),
        ...(parameters.length ? { parameters } : {}),
        ...(route.body ? { requestBody: { required: Boolean(schema && (route.tag === 'IT assets' && ['post', 'patch'].includes(route.method) || Array.isArray((schema as { required?: unknown }).required) && (schema as { required: unknown[] }).required.length)), ...(schema ? {} : { description: 'See the route implementation for supported fields; this schema is not yet specified.' }), content: { 'application/json': { schema: schema || { type: 'object', additionalProperties: true } } } } } : {}),
        responses: { '200': { description: 'Request processed; response shape depends on the operation' },
          ...(route.tag === 'IT assets' ? {
            '400': { description: 'Invalid input or asset/category business rule' },
            '403': { description: 'Action or record is outside the caller’s access scope' },
            '404': { description: 'Requested asset, request or history record was not found' },
            '409': { description: 'Stale version/revision, duplicate identifiers or conflicting lifecycle state; refresh before retrying' },
            ...(route.method === 'post' && ['/it/assets', '/it/assets/requests', '/it/assets/statuses'].includes(route.path) ? { '201': { description: 'Created successfully' } } : {}),
          } : {}), ...(route.tag === 'Approval flows' ? approvalFlowErrorResponses : {}),
          ...(route.public ? {} : { '401': { description: 'Authentication required' } }) },
      },
    };
  }
  return paths;
}

export default addMissingOperations

export function addOperationDescriptions(documentedPaths: Record<string, unknown>) {
  const paths = { ...documentedPaths } as Record<string, Record<string, any>>;
  for (const path of Object.values(paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const operation = path[method];
      if (!operation || operation.description) continue;
      const summary = operation.summary || 'Process this request';
      const auth = operation.security?.length
        ? 'Authentication: send a Bearer access token.'
        : 'Authentication: this endpoint is public.';
      const body = operation.requestBody
        ? 'Request body: send JSON that matches the schema below.'
        : 'Request body: none.';
      operation.description = `${summary}. ${auth} ${body}`;
    }
  }
  return paths;
}
