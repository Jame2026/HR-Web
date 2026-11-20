import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const lock = jest.fn();
const findMany = jest.fn();
const create = jest.fn();
const tx = { $queryRaw: lock, leave_requests: { findMany, create } };
const prisma = { $transaction: jest.fn((run) => run(tx)) };
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const { LeaveRequestMutationService } = await import('../services/leave-request-mutation.service.js');

const employeeId = '11111111-1111-4111-8111-111111111111';
const input = {
  employeeId, leaveType: 'sick', startDate: '2026-11-12', endDate: '2026-11-14', days: 3, reason: 'flu', status: 'pending',
};
const service = new LeaveRequestMutationService();

beforeEach(() => {
  jest.clearAllMocks();
  findMany.mockResolvedValue([]);
  create.mockResolvedValue({ id: 'created', days: 3 });
});

describe('leave creation overlap guard', () => {
  test('locks the employee before checking for overlapping leave', async () => {
    await service.create(input);
    expect(lock).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(lock.mock.invocationCallOrder[0]).toBeLessThan(findMany.mock.invocationCallOrder[0]);
    expect(findMany.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[0]);
  });

  test('checks pending and approved leave for the same employee only', async () => {
    await service.create(input);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        employee_id: employeeId,
        status: { in: ['pending', 'approved', 'PENDING', 'APPROVED'] },
        deleted_at: null,
        OR: [{ start_date: { lte: new Date('2026-11-14T00:00:00.000Z') }, end_date: { gte: new Date('2026-11-12T00:00:00.000Z') } }],
      },
    }));
  });

  test('rejects an overlapping request without creating a row', async () => {
    findMany.mockResolvedValue([{ start_date: new Date('2026-11-10T00:00:00.000Z'), end_date: new Date('2026-11-13T00:00:00.000Z') }]);
    await expect(service.create(input)).rejects.toMatchObject({
      statusCode: 409,
      message: 'This employee already has a pending or approved leave from 2026-11-10 to 2026-11-13',
    });
    expect(create).not.toHaveBeenCalled();
  });

  test('creates the request with parsed dates when no overlap exists', async () => {
    await service.create(input);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        employee_id: employeeId,
        leave_type: 'sick',
        start_date: new Date('2026-11-12T00:00:00.000Z'),
        end_date: new Date('2026-11-14T00:00:00.000Z'),
        days: 3,
        status: 'pending',
      }),
    });
  });
});
