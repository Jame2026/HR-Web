import assert from 'node:assert/strict';
import test from 'node:test';
import { canReceiveAssets } from '../src/features/it-assets-tools/it/components/assignments/assignmentRecords';

test('new assignment and movement pickers exclude onboarding and other non-active employees', () => {
    const employees = [
        { id: 'employed', status: 'active' },
        { id: 'new-hire', status: 'onboarding' },
        { id: 'former', status: 'inactive' },
        { id: 'suspended', status: 'suspended' },
        { id: 'away', status: 'on_leave' },
        { id: 'unknown' },
    ];
    assert.deepEqual(employees.filter(canReceiveAssets).map((employee) => employee.id), ['employed']);
});
