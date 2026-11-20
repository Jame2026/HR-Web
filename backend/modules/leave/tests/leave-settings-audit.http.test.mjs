import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const auditCreate = jest.fn();
const getModuleAccess = jest.fn();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: { audit_logs: { create: auditCreate } } }));
jest.unstable_mockModule('../../../middleware/guards/module-access.middleware.js', () => ({ getModuleAccess, assertRecordAccess: jest.fn() }));
const service = {
  saveType: jest.fn(),
  saveRule: jest.fn(),
  toggleRule: jest.fn(),
  deleteRule: jest.fn(),
};
jest.unstable_mockModule('../services/leave-settings-data.service.js', () => ({ leaveSettingsDataService: service }));
const { LeaveSettingsDataController } = await import('../controllers/leave-settings-data.controller.js');

const leaveType = {
  code: 'AL', name: 'Annual Leave', period_type: 'daily', rate: 1, allow_compensatory: false, is_unpaid: false,
  eligible_for: 'both', excluded_contract_types: [], request_in_advance: false, require_attachment: false, is_active: true,
};
const req = (body = {}, params = {}) => ({ body, params, user: { email: 'admin@example.com', role: 'Super Admin' } });
let res, next;

beforeEach(() => {
  jest.clearAllMocks();
  auditCreate.mockResolvedValue({});
  getModuleAccess.mockResolvedValue({ global: true });
  res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  next = jest.fn();
});

describe('leave settings audit trail', () => {
  test('records a created leave type', async () => {
    service.saveType.mockResolvedValue({ id: 'type-1', code: 'AL', name: 'Annual Leave' });
    await new LeaveSettingsDataController().saveType(req(leaveType), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({
      module: 'leave', action: 'created', entity_type: 'leave_type', entity_id: 'type-1', actor_name: 'admin@example.com',
    }) });
  });

  test('records an updated leave type', async () => {
    service.saveType.mockResolvedValue({ id: 'type-1', code: 'AL', name: 'Annual Leave' });
    await new LeaveSettingsDataController().saveType(req({ ...leaveType, id: '11111111-1111-4111-8111-111111111111' }), res, next);
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'updated', entity_type: 'leave_type' }) });
  });

  test('records rule toggles and deletions', async () => {
    service.toggleRule.mockResolvedValue({ id: 'rule-1', code: 'Expat', name: 'Expat Rule', status: 'Disabled' });
    service.deleteRule.mockResolvedValue(undefined);
    const controller = new LeaveSettingsDataController();
    await controller.toggleRule(req({}, { id: 'rule-1' }), res, next);
    await controller.deleteRule(req({}, { id: 'rule-2' }), res, next);
    expect(auditCreate).toHaveBeenNthCalledWith(1, { data: expect.objectContaining({ action: 'updated', entity_type: 'leave_entitlement_rule', entity_id: 'rule-1' }) });
    expect(auditCreate).toHaveBeenNthCalledWith(2, { data: expect.objectContaining({ action: 'deleted', entity_type: 'leave_entitlement_rule', entity_id: 'rule-2' }) });
  });

  test('a failed audit write never fails the mutation', async () => {
    auditCreate.mockRejectedValue(new Error('audit table unavailable'));
    service.saveType.mockResolvedValue({ id: 'type-1', code: 'AL', name: 'Annual Leave' });
    await new LeaveSettingsDataController().saveType(req(leaveType), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
