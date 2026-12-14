import { prisma } from '../../../config/database.js';
import { timeRequestRepository } from '../repositories/time-request.repository.js';
import { NotFoundError } from '../../../utils/http-error.js';

export class TimeRequestService {
  /**
   * Fetch and serialize requests using the caller's access filters.
   */
  async list(where: Record<string, unknown>) {
    const rows = await timeRequestRepository.findMany(where as any);
    return rows.map((row: any) => this.serialize(row));
  }

  /**
   * Find an active request or throw NotFoundError.
   */
  async findActive(id: string) {
    const request = await timeRequestRepository.findActive(id);
    if (!request) throw new NotFoundError('Time request not found');
    return request;
  }

  /**
   * Create a request from validated data and return its display relations.
   */
  async create(data: any) {
    return this.serialize(await timeRequestRepository.create(data));
  }

  /**
   * Update a request; the caller must enforce permissions and status rules.
   */
  async update(id: string, data: any) {
    return this.serialize(await timeRequestRepository.update(id, data));
  }

  /**
   * Soft-delete the request without reversing attendance changes.
   */
  async softDelete(id: string) {
    return timeRequestRepository.update(id, { deleted_at: new Date(), updated_at: new Date() });
  }

  /**
   * Record request activity; audit failures do not stop the workflow.
   */
  async audit(action: 'created' | 'updated' | 'deleted', request: any, actor: { email?: string; role?: string }, description: string) {
    await prisma.audit_logs.create({ data: { module: 'attendance', action, entity_type: 'time_request', entity_id: request.id, actor_name: actor.email || 'Unknown', actor_role: actor.role || 'Staff', description, branch_id: request.branch_id } }).catch(() => undefined);
  }

  /**
   * Format dates, times, and relations for the frontend without timezone shifts.
   */
  serialize(request: any) {
    const employee = request.employees_time_requests_employee_idToemployees;
    return { ...request, date: request.date.toISOString().slice(0, 10), requested_time_in: request.requested_time_in?.toISOString().slice(11, 19) ?? null, requested_time_out: request.requested_time_out?.toISOString().slice(11, 19) ?? null, employees: employee, approvers: request.employees_time_requests_approver_idToemployees, requester_name: employee?.display_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || 'Staff' };
  }
}

export const timeRequestService = new TimeRequestService();
