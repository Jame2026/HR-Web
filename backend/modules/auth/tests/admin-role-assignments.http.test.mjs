import { beforeEach, expect, jest, test } from '@jest/globals';

const assignments = {
  findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(),
  updateMany: jest.fn(), update: jest.fn(), create: jest.fn(), delete: jest.fn(),
};
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: { user_role_assignments: assignments, users: { delete: jest.fn() } } }));
jest.unstable_mockModule('../services/admin-auth-helpers.js', () => ({ callerRole: jest.fn(async () => ({})), assertUserManager: jest.fn() }));
const { manageRole } = await import('../services/admin-role-assignments.service.js');
beforeEach(() => jest.clearAllMocks());

test('role updates require a positive integer role ID and a real assignment target', async () => {
  await expect(manageRole('manager', undefined, { action: 'update_role', roleId: '1.5', email: 'a@example.test' })).rejects.toThrow('Valid role_id is required');
  await expect(manageRole('manager', undefined, { action: 'update_role', roleId: 1, email: '   ' })).rejects.toThrow('Valid assignment_id or email is required');
  expect(assignments.findFirst).not.toHaveBeenCalled();
  expect(assignments.create).not.toHaveBeenCalled();
});

test('granting by email normalizes the address and creates an assignment', async () => {
  assignments.findFirst.mockResolvedValue(null);
  await manageRole('manager', undefined, { action: 'update_role', roleId: '3', email: ' USER@Example.test ' });
  expect(assignments.create).toHaveBeenCalledWith({ data: { email: 'user@example.test', display_name: null, role_id: 3 } });
});

test('a fractional assignment ID cannot be used for deletion', async () => {
  await expect(manageRole('manager', undefined, { action: 'restore_assignment', assignmentId: '1.5' })).rejects.toThrow('Valid assignment_id is required');
  expect(assignments.updateMany).not.toHaveBeenCalled();
});
