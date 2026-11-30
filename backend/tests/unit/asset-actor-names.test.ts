import assert from 'node:assert/strict';
import test from 'node:test';
import {
  actorIdentifiers,
  matchActorName,
  resolveActorNames,
  type ActorEmployee,
} from '../../modules/it-management/assets/services/asset-actor-names.js';

const employee = (overrides: Partial<ActorEmployee>): ActorEmployee => ({
  first_name: 'Sok', last_name: 'Dara', email: null, phone: null, ...overrides,
});

test('a phone login actor matches the employee by phone number', () => {
  const ids = actorIdentifiers('0975239318@phone.hrmsystem.local');
  assert.ok(ids?.phones.includes('0975239318'));
  assert.ok(ids?.phones.includes('+855975239318'));
  assert.equal(matchActorName('0975239318@phone.hrmsystem.local', [employee({ phone: '+855975239318' })]), 'Sok Dara');
});

test('an email actor matches case-insensitively', () => {
  assert.equal(matchActorName('IT.Admin@Company.com', [employee({ email: 'it.admin@company.com', first_name: 'Vanna', last_name: null })]), 'Vanna');
});

test('ambiguous or unknown actors are never guessed', () => {
  const twins = [employee({ phone: '0975239318' }), employee({ phone: '975239318', first_name: 'Other' })];
  assert.equal(matchActorName('0975239318@phone.hrmsystem.local', twins), null);
  assert.equal(matchActorName('nobody@company.com', twins), null);
  assert.equal(actorIdentifiers('System'), null);
});

test('resolveActorNames looks up once and leaves unmatched actors out', async () => {
  let calls = 0;
  const db = {
    employees: {
      findMany: async () => {
        calls += 1;
        return [employee({ phone: '0975239318' })];
      },
    },
  } as unknown as Parameters<typeof resolveActorNames>[0];
  const names = await resolveActorNames(db, [
    '0975239318@phone.hrmsystem.local', '0975239318@phone.hrmsystem.local', 'ghost@company.com', 'System', null,
  ]);
  assert.equal(calls, 1);
  assert.deepEqual([...names], [['0975239318@phone.hrmsystem.local', 'Sok Dara']]);
  assert.equal((await resolveActorNames(db, ['System', null])).size, 0);
  assert.equal(calls, 1);
});
