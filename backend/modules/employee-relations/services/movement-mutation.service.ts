import { Prisma, type employee_movements } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import type { AuthenticatedUser } from '../../../shared/middleware/auth.middleware.js';
import { cacheService } from '../../../services/cache.service.js';
import { AppError, ConflictError, ValidationError } from '../../../utils/http-error.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { assertMovementAccess, type MovementAccessCache } from '../policies/movement-access-policy.js';
import { deltaValues, movementSnapshot, type MovementCreate, type MovementUpdate } from '../policies/movement-patch-policy.js';
import {
  PreviewRollback,
  assertRevision,
  auditMovement,
  day,
  employeeWrite,
  isJoin,
  loadLockedMovement,
  storedDelta,
  timestamp,
} from './movement-mutation-helpers.js';
import { prepareCreateMovement, prepareScheduledApply, writeCreateMovement } from './movement-create-helpers.js';
import { reverseAppliedMovement, updateJoinMovement, updateTrackedMovement } from './movement-update-helpers.js';

export class MovementMutationService {
  constructor(private readonly db = prisma, private readonly clock = () => new Date()) {}

  async create(user: AuthenticatedUser, input: MovementCreate) {
    const now = this.clock();
    const row = await this.db.$transaction(async (tx) => {
      const prepared = await prepareCreateMovement(tx, user, input, now);
      return writeCreateMovement(tx, user, input, now, prepared);
    });
    cacheService.invalidatePrefix('http:');
    return row;
  }

  async createMany(user: AuthenticatedUser, rows: { rowNumber: number; input: MovementCreate }[]) {
    const now = this.clock();
    const timeout = Math.min(180_000, Math.max(15_000, rows.length * 1_500));
    const accessCache: MovementAccessCache = new Map();
    const created = await this.db.$transaction(async (tx) => (
      rows.reduce(
        (chain, { rowNumber, input }) => chain.then(async (out) => {
          try {
            const prepared = await prepareCreateMovement(tx, user, input, now, accessCache);
            out.push(await writeCreateMovement(tx, user, input, now, prepared));
            return out;
          } catch (error) {
            if (error instanceof AppError) throw new ValidationError(error.message, { rowNumber, ...error.details });
            throw error;
          }
        }),
        Promise.resolve<employee_movements[]>([]),
      )
    ), { timeout, maxWait: 15_000 });
    cacheService.invalidatePrefix('http:');
    return created;
  }

  async previewMany(user: AuthenticatedUser, rows: { rowNumber: number; input: MovementCreate }[]) {
    const now = this.clock();
    const timeout = Math.min(180_000, Math.max(15_000, rows.length * 1_000));
    const accessCache: MovementAccessCache = new Map();
    type PreviewResult = { rowNumber: number; ok: boolean; message?: string; details?: any };
    try {
      await this.db.$transaction(async (tx) => {
        const results = await rows.reduce(
          (chain, { rowNumber, input }) => chain.then(async (acc) => {
            try {
              await prepareCreateMovement(tx, user, input, now, accessCache);
              acc.push({ rowNumber, ok: true });
            } catch (error) {
              if (!(error instanceof AppError)) throw error;
              acc.push({ rowNumber, ok: false, message: error.message, details: error.details });
            }
            return acc;
          }),
          Promise.resolve<PreviewResult[]>([]),
        );
        throw new PreviewRollback(results);
      }, { timeout, maxWait: 15_000 });
      return [];
    } catch (error) {
      if (error instanceof PreviewRollback) {
        return error.results as PreviewResult[];
      }
      throw error;
    }
  }

  async update(user: AuthenticatedUser, id: string, input: MovementUpdate) {
    const now = this.clock();
    const row = await this.db.$transaction(async (tx) => {
      const { employee, movement } = await loadLockedMovement(tx, id);
      await assertMovementAccess(tx, user, employee, {});
      assertRevision(movement, input.expected_updated_at);
      const { employee_changes: changes, expected_updated_at: _expected, ...metadata } = input;
      if (isJoin(movement.title) || (input.title && isJoin(input.title))) {
        return updateJoinMovement(tx, { user, employee, movement, input, changes, metadata, now });
      }

      const common = {
        ...metadata,
        effective_date: input.effective_date ? new Date(`${input.effective_date}T00:00:00Z`) : movement.effective_date,
        updated_at: timestamp(movement.updated_at, now),
      };
      if (!movement.application_status) {
        if (changes !== undefined) throw new ConflictError('Legacy movements are history-only; preview employee corrections first');
        const updated = await tx.employee_movements.update({
          where: { id },
          data: common as Prisma.employee_movementsUncheckedUpdateInput,
        });
        await auditMovement(tx, user, updated, 'updated', 'Updated legacy movement history only');
        return updated;
      }
      return updateTrackedMovement(tx, { user, employee, movement, input, changes, common, now });
    });
    cacheService.invalidatePrefix('http:');
    return row;
  }

  async remove(user: AuthenticatedUser, id: string, expected?: string) {
    const now = this.clock();
    const row = await this.db.$transaction(async (tx) => {
      const { employee, movement } = await loadLockedMovement(tx, id);
      await assertMovementAccess(tx, user, employee, {});
      if (isJoin(movement.title)) throw new ConflictError('Original Join history cannot be deleted');
      if (movement.application_status) assertRevision(movement, expected);
      const delta = storedDelta(movement);

      let keptFields: string[] = [];
      if (movement.application_status === 'applied') {
        keptFields = await reverseAppliedMovement(tx, { user, employee, movement, delta });
      } else if (movement.application_status) {
        await assertMovementAccess(tx, user, employee, deltaValues(delta, 'after'));
      }

      const removed = await tx.employee_movements.update({
        where: { id },
        data: { deleted_at: now, updated_at: timestamp(movement.updated_at, now) },
      });
      const keptSuffix = keptFields.length
        ? ` (kept ${keptFields.length} field(s) edited after this record: ${keptFields.join(', ')})`
        : '';
      const description = movement.application_status === 'applied'
        ? `Deleted and reversed latest employee movement${keptSuffix}`
        : 'Deleted employee movement history';
      await auditMovement(tx, user, removed, 'deleted', description);
      return removed;
    });
    cacheService.invalidatePrefix('http:');
    return row;
  }

  async applyScheduled(id: string, now = this.clock(), options: { force?: boolean } = {}) {
    const upcoming = (date: Date) => !options.force && day(date) > getCambodiaDateStr(now);
    const result = await this.db.$transaction(async (tx) => {
      const initial = await tx.employee_movements.findFirst({ where: { id, deleted_at: null, application_status: 'pending' } });
      if (!initial || upcoming(initial.effective_date)) return false;
      await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${initial.employee_id}::uuid FOR UPDATE`;
      const movement = await tx.employee_movements.findFirst({ where: { id, deleted_at: null, application_status: 'pending' } });
      if (!movement || upcoming(movement.effective_date)) return false;

      const prepared = await prepareScheduledApply(tx, movement, now);
      if (!prepared) return true;
      const { user, employee, patch } = prepared;

      if (Object.keys(patch).length) await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(patch) });
      const applied = await tx.employee_movements.update({
        where: { id },
        data: {
          application_status: 'applied',
          application_error: null,
          applied_at: now,
          updated_at: timestamp(movement.updated_at, now),
          previous_values: movementSnapshot(employee),
          new_values: movementSnapshot({ ...employee, ...patch }),
        },
      });
      await auditMovement(tx, user, applied, 'updated', 'Applied scheduled employee movement');
      return true;
    });
    if (result) cacheService.invalidatePrefix('http:');
    return result;
  }
}

export const movementMutationService = new MovementMutationService();
