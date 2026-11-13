import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const getModuleAccess = jest.fn();
const assertRecordAccess = jest.fn();
const calculateScheduledAnnualLeave = jest.fn();
jest.unstable_mockModule('../../../middleware/guards/module-access.middleware.js', () => ({ getModuleAccess, assertRecordAccess }));
jest.unstable_mockModule('../services/annual-leave-schedule.js', () => ({ calculateScheduledAnnualLeave }));
jest.unstable_mockModule('../services/leave-request-mutation.service.js', () => ({ leaveRequestMutationService: {}, LeaveRequestMutationService: class {} }));
const { LeaveRequestMutationController } = await import('../controllers/leave-request-mutation.controller.js');

const employeeId = '11111111-1111-4111-8111-111111111111';
const otherId = '22222222-2222-4222-8222-222222222222';
let service, res, next, body;
beforeEach(() => {
  jest.resetAllMocks();
  body = { employee_id: otherId, leave_type: 'sick', start_date: '2026-11-12', end_date: '2026-11-12', days: 1, status: 'pending' };
  service = { findEmployee: jest.fn().mockResolvedValue({ id: otherId, branch_id: 'branch' }), create: jest.fn().mockResolvedValue({ id: 'leave', days: 1 }), audit: jest.fn().mockResolvedValue(undefined) };
  getModuleAccess.mockResolvedValue({ global: false, employeeId });
  res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  next = jest.fn();
});
const create = () => new LeaveRequestMutationController(service).create({ body }, res, next);

describe('leave creation', () => {
  test('checks record access for pending leave for another employee', async () => {
    await create();
    expect(assertRecordAccess).toHaveBeenCalledWith(expect.anything(), { employeeId: otherId, branchId: 'branch' }, { allowOwn: false });
    expect(service.create).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });
  test('allows an employee to submit their own pending leave', async () => {
    service.findEmployee.mockResolvedValue({ id: employeeId, branch_id: 'branch' });
    await create();
    expect(assertRecordAccess).not.toHaveBeenCalled();
    expect(service.create).toHaveBeenCalled();
  });
  test('rejects approved leave for a non-global administrator', async () => {
    body.status = 'approved';
    await create();
    expect(next.mock.calls[0][0].message).toBe('Only a global administrator can create approved leave');
    expect(service.create).not.toHaveBeenCalled();
  });
  test('rejects self-approval even for a global administrator', async () => {
    body.status = 'approved';
    getModuleAccess.mockResolvedValue({ global: true, employeeId: otherId });
    await create();
    expect(next.mock.calls[0][0].message).toBe('Self-approval is not allowed');
    expect(service.create).not.toHaveBeenCalled();
  });
  test('calculates annual leave before creating an approved request', async () => {
    body.status = 'approved'; body.leave_type = 'annual';
    getModuleAccess.mockResolvedValue({ global: true, employeeId });
    calculateScheduledAnnualLeave.mockResolvedValue({ days: 0.5 });
    await create();
    expect(calculateScheduledAnnualLeave).toHaveBeenCalledWith(expect.objectContaining({ employee_id: otherId, period: 'daily' }));
    expect(service.create).toHaveBeenCalledWith({ employeeId: otherId, leaveType: 'annual', startDate: body.start_date, endDate: body.end_date, days: 0.5, reason: '', status: 'approved', period: { period: 'daily', start_minute: null, end_minute: null } });
    expect(service.audit).toHaveBeenCalledWith(expect.anything(), 'approved', 'leave', expect.any(String), 'branch');
  });
});
