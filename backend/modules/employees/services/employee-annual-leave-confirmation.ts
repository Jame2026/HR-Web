import type { Prisma } from '@prisma/client';
import { AL_PROBATION_STATUS } from '../../leave/services/annual-leave-rollover-rules.js';
import { toDateOnly } from '../../leave/services/annual-leave-carry-forward.js';

interface ConfirmationFacts {
  hiring_status: string | null;
  al_confirmed_at: Date | null;
  start_date: Date | null;
  join_date: Date;
}

type EmployeePatch = Record<string, unknown>;

function isOnProbation(status: unknown): boolean {
  return typeof status === 'string' && status.trim().toLowerCase() === AL_PROBATION_STATUS;
}

function leavingProbation(previous: ConfirmationFacts, patch: EmployeePatch): boolean {
  return 'hiring_status' in patch && isOnProbation(previous.hiring_status) && !isOnProbation(patch.hiring_status);
}

function alreadyConfirmed(previous: ConfirmationFacts): boolean {
  const confirmed = toDateOnly(previous.al_confirmed_at);
  return confirmed !== null && confirmed <= toDateOnly(previous.join_date)!;
}

function confirmationDate(previous: ConfirmationFacts): string {
  return toDateOnly(previous.start_date) ?? toDateOnly(previous.join_date)!;
}

/**
 * Stamps `al_confirmed_at` the moment an employee leaves probation. Until then the value stays
 * NULL, which is what makes the rollover skip them and the back-fill apply on confirmation.
 */
export function annualLeaveConfirmationPatch(previous: ConfirmationFacts, patch: EmployeePatch): EmployeePatch {
  if (!leavingProbation(previous, patch)) return {};
  if (alreadyConfirmed(previous)) return {};
  return { al_confirmed_at: new Date(`${confirmationDate(previous)}T00:00:00.000Z`) };
}

/**
 * Back-filled months that belong to an already-completed leave year go through the same 6-day
 * cap as a year-end carry, so confirmation is never a way to bypass it.
 */
export async function stampAnnualLeaveConfirmation(
  tx: Prisma.TransactionClient,
  employeeId: string,
  previous: ConfirmationFacts,
  patch: EmployeePatch,
): Promise<void> {
  if (!leavingProbation(previous, patch) || alreadyConfirmed(previous)) return;

  const confirmedOn = confirmationDate(previous);
  const confirmedYear = Number(confirmedOn.slice(0, 4));
  const previousYear = confirmedYear - 1;

  const result = await tx.$queryRaw<Array<{ found: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM public.al_carry_forwards
       WHERE from_year = ${previousYear}::int AND employee_id = ${employeeId}::uuid
    ) AS found`;

  if (!result[0]?.found) return;

  // The previous year is already closed, so that part of the back-fill must be capped now.
  await tx.$executeRaw`
    UPDATE public.al_carry_forwards
       SET processed_at = now()
     WHERE from_year = ${previousYear}::int AND employee_id = ${employeeId}::uuid`;
}
