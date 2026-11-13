import { test, afterAll } from '@jest/globals';
import bcrypt from 'bcryptjs';
import { createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { writeFileSync } from 'node:fs';

if (!process.env.E2E_STAFF_LOGIN || !process.env.E2E_STAFF_PASSWORD) throw new Error('Provide the employee test credentials through environment variables.');
process.env.NODE_ENV = 'test';
await createTestApp();
const { prisma } = await import('../../../config/database.js');
afterAll(() => prisma.$disconnect());
test('inspect account mapping without editing data or exposing credentials', async () => {
  const raw = process.env.E2E_STAFF_LOGIN.replace(/\D/g, '');
  let national = raw;
  if (raw.startsWith('855')) national = `0${raw.slice(3)}`;
  else if (!raw.startsWith('0')) national = `0${raw}`;
  const tail = national.slice(1);
  const phones = [...new Set([raw, national, tail, `855${tail}`, `+855${tail}`])];
  const direct = await prisma.users.findMany({ where: {
    deleted_at: null, OR: [
      ...[`${national}@phone.hrmsystem.local`, `${raw}@phone.hrmsystem.local`].map(email => ({ email: { equals: email, mode: 'insensitive' } })),
      { phone: { in: phones } },
    ],
  }, select: { encrypted_password: true, banned_until: true } });
  const employee = await prisma.employees.findFirst({ where: { phone: { in: phones }, deleted_at: null }, select: { email: true } });
  const byEmployeeEmail = employee?.email ? await prisma.users.findFirst({ where: { email: { equals: employee.email, mode: 'insensitive' }, deleted_at: null }, select: { encrypted_password: true, banned_until: true } }) : null;
  const matches = async row => Boolean(row?.encrypted_password && await bcrypt.compare(process.env.E2E_STAFF_PASSWORD, row.encrypted_password));
  const result = {
    directPhoneAccountCount: direct.length,
    directPhonePasswordMatches: (await Promise.all(direct.map(matches))).some(Boolean),
    directPhoneAccountBanned: direct.some(row => Boolean(row.banned_until)),
    employeeRecordFound: Boolean(employee),
    loginAccountFoundViaEmployeeEmail: Boolean(byEmployeeEmail),
    employeeEmailAccountPasswordMatches: await matches(byEmployeeEmail),
  };
  const normalizedEmployees = await prisma.$queryRaw`
    SELECT email FROM public.employees
    WHERE deleted_at IS NULL AND regexp_replace(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), '^855', '0') = ${national}
    LIMIT 2`;
  const normalizedAccounts = await prisma.$queryRaw`
    SELECT encrypted_password, banned_until FROM auth.users
    WHERE deleted_at IS NULL AND regexp_replace(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), '^855', '0') = ${national}
    LIMIT 2`;
  const alternateSyntheticAccounts = await prisma.users.findMany({
    where: { deleted_at: null, email: { endsWith: `${tail}@phone.hrmsystem.local`, mode: 'insensitive' } },
    select: { encrypted_password: true }, take: 2,
  });
  Object.assign(result, {
    normalizedEmployeeRecordFound: normalizedEmployees.length > 0,
    normalizedPhoneAccountFound: normalizedAccounts.length > 0,
    normalizedPhonePasswordMatches: (await Promise.all(normalizedAccounts.map(matches))).some(Boolean),
    alternateSyntheticAccountFound: alternateSyntheticAccounts.length > 0,
    alternateSyntheticPasswordMatches: (await Promise.all(alternateSyntheticAccounts.map(matches))).some(Boolean),
  });
  writeFileSync('docs/task02/staff-account-diagnostic.json', JSON.stringify(result, null, 2));
});
