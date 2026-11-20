import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const invalidatePrefix = jest.fn();
const getModuleAccess = jest.fn();
const assertRecordAccess = jest.fn();
jest.unstable_mockModule('../../../services/cache.service.js', () => ({ cacheService: { invalidatePrefix } }));
jest.unstable_mockModule('../../../middleware/guards/module-access.middleware.js', () => ({ getModuleAccess, assertRecordAccess }));
jest.unstable_mockModule('../services/annual-leave-schedule.js', () => ({ calculateScheduledAnnualLeave: jest.fn() }));
jest.unstable_mockModule('../services/leave-request-mutation.service.js', () => ({ LeaveRequestMutationService: class {}, leaveRequestMutationService: {} }));
const { LeaveRequestMutationController } = await import('../controllers/leave-request-mutation.controller.js');

const employeeId = '11111111-1111-4111-8111-111111111111';
const leaveId = '33333333-3333-4333-8333-333333333333';
const prefixes = () => invalidatePrefix.mock.calls.map(([prefix]) => prefix).sort();
let service, res, next;

beforeEach(() => {
  jest.clearAllMocks();
  getModuleAccess.mockResolvedValue({ global: false, employeeId, branchId: 'branch' });
  service = {
    findEmployee: jest.fn().mockResolvedValue({ id: employeeId, branch_id: 'branch' }),
    create: jest.fn().mockResolvedValue({ id: 'leave', days: 1 }),
    loadLeaves: jest.fn().mockResolvedValue([{ id: leaveId, employee_id: employeeId, status: 'pending', reason: '', branchId: 'branch' }]),
    delete: jest.fn().mockResolvedValue({ id: leaveId }),
    cancel: jest.fn().mockResolvedValue({ count: 1 }),
    actorName: jest.fn().mockResolvedValue('Actor'),
    audit: jest.fn().mockResolvedValue(undefined),
  };
  res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  next = jest.fn();
});

describe('leave mutation cache invalidation', () => {
  test('creating leave invalidates leaves, attendance and http caches', async () => {
    const controller = new LeaveRequestMutationController(service);
    await controller.create({
      body: { employee_id: employeeId, leave_type: 'sick', start_date: '2026-11-12', end_date: '2026-11-12', days: 1 },
    }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(prefixes()).toEqual(['attendance:', 'http:', 'leaves:']);
  });

  test('deleting leave invalidates leaves, attendance and http caches', async () => {
    const controller = new LeaveRequestMutationController(service);
    await controller.delete({ params: { id: leaveId } }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(prefixes()).toEqual(['attendance:', 'http:', 'leaves:']);
  });

  test('cancelling leave invalidates leaves, attendance and http caches', async () => {
    const controller = new LeaveRequestMutationController(service);
    await controller.cancel({ params: { id: leaveId }, body: { reason: 'changed plans' } }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(prefixes()).toEqual(['attendance:', 'http:', 'leaves:']);
  });
});
