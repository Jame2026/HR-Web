import { Prisma } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';

/** Leave dated in a year that has already been rolled over must be unlocked by an HR admin. */
export function rolledOverYearMessage(year: number, employeeId: string): string {
  return (
    `${year} annual leave has already been rolled forward for this employee. ` +
    `An HR administrator must re-run the ${year} rollover before ${year} leave can be changed.`
  );
}

/**
 * True when a completed carry-forward row exists for every listed employee in `year`.
 * Uses raw SQL because `al_carry_forwards` is not part of the Prisma model surface yet.
 */
export async function isLeaveYearLocked(
  client: Prisma.TransactionClient | PrismaClientLike,
  year: number,
  employeeId: string,
): Promise<boolean> {
  const rows = await client.$queryRaw<Array<{ found: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM public.al_carry_forwards
       WHERE from_year = ${year}::int AND employee_id = ${employeeId}::uuid
    ) AS found`;
  return Boolean(rows[0]?.found);
}

/** Throws a 409 the client can act on: which year, and that an HR re-run unlocks it. */
export async function assertLeaveYearOpen(
  client: Prisma.TransactionClient | PrismaClientLike,
  employeeId: string,
  dates: Array<string | Date | null | undefined>,
): Promise<void> {
  const years = new Set<number>();
  for (const date of dates) {
    if (!date) continue;
    const iso = typeof date === 'string' ? date.slice(0, 10) : date.toISOString().slice(0, 10);
    const year = Number(iso.slice(0, 4));
    if (Number.isInteger(year)) years.add(year);
  }

  for (const year of years) {
    if (await isLeaveYearLocked(client, year, employeeId)) {
      throw new ConflictError(rolledOverYearMessage(year, employeeId));
    }
  }
}

/** Minimal shape both PrismaClient and TransactionClient satisfy for the raw check. */
export interface PrismaClientLike {
  $queryRaw<T = unknown>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
}
