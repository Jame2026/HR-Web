import { prisma } from '../../../../config/database.js';
import { cacheService } from '../../../../services/cache.service.js';
import { Prisma } from '@prisma/client';
import { ValidationError } from '../../../../utils/http-error.js';

export async function getBranches() {
    return cacheService.getOrSet(
      'ref:branches',
      async () => {
        return prisma.branches.findMany({
          where: { deleted_at: null },
          orderBy: { name: 'asc' },
        });
      },
      86400
    );
  }

export async function getWorkLocations(branchId?: string) {
    const key = branchId ? `ref:work_locations:${branchId}` : 'ref:work_locations:all';
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.work_locations.findMany({
          where: {
            deleted_at: null,
            ...(branchId ? { branch_id: branchId } : {}),
          },
          orderBy: { name: 'asc' },
        });
      },
      86400
    );
  }
export function getWorkLocationScope(id: string) {
    return prisma.work_locations.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true } });
  }

export async function createWorkLocation(input: Record<string, unknown>) {
    const { auto_checkout_time, is_auto_checkout_enabled, additional_branch_ids: _additional, ...data } = input;
    const site = await prisma.$transaction(async (tx) => {
      const created = await tx.work_locations.create({ data: data as Prisma.work_locationsUncheckedCreateInput });
      if (typeof auto_checkout_time === 'string') await tx.system_settings.upsert({ where: { key: `site_auto_checkout_time_${created.id}` }, create: { key: `site_auto_checkout_time_${created.id}`, value: auto_checkout_time, type: 'string' }, update: { value: auto_checkout_time, updated_at: new Date() } });
      if (typeof is_auto_checkout_enabled === 'boolean') await tx.system_settings.upsert({ where: { key: `site_auto_checkout_enabled_${created.id}` }, create: { key: `site_auto_checkout_enabled_${created.id}`, value: String(is_auto_checkout_enabled), type: 'string' }, update: { value: String(is_auto_checkout_enabled), updated_at: new Date() } });
      return created;
    });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
  }
export async function updateWorkLocation(id: string, input: Record<string, unknown>) {
    const { auto_checkout_time, is_auto_checkout_enabled, additional_branch_ids: _additional, ...data } = input;
    if (auto_checkout_time !== undefined && typeof auto_checkout_time !== 'string') throw new ValidationError('auto_checkout_time must be a string');
    if (is_auto_checkout_enabled !== undefined && typeof is_auto_checkout_enabled !== 'boolean') throw new ValidationError('is_auto_checkout_enabled must be a boolean');
    const settings: Array<[string, string]> = [];
    if (auto_checkout_time !== undefined) settings.push([`site_auto_checkout_time_${id}`, auto_checkout_time]);
    if (is_auto_checkout_enabled !== undefined) settings.push([`site_auto_checkout_enabled_${id}`, String(is_auto_checkout_enabled)]);
    const site = await prisma.$transaction(async (tx) => {
      const updated = await tx.work_locations.update({ where: { id }, data: data as Prisma.work_locationsUncheckedUpdateInput });
      for (const [key, value] of settings) {
        await tx.system_settings.upsert({ where: { key }, create: { key, value, type: 'string' }, update: { value, updated_at: new Date() } });
      }
      return updated;
    });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
  }
export async function setDefaultWorkLocation(id: string) {
    const site = await prisma.$transaction(async (tx) => {
      const selected = await tx.work_locations.findUniqueOrThrow({ where: { id } });
      await tx.work_locations.updateMany({ where: { branch_id: selected.branch_id, deleted_at: null }, data: { is_default: false } });
      return tx.work_locations.update({ where: { id }, data: { is_default: true } });
    });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
  }
export async function deleteWorkLocation(id: string) {
    const site = await prisma.work_locations.update({ where: { id }, data: { deleted_at: new Date() } });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
  }

export async function getDepartments(branchId?: string) {
    const key = branchId ? `ref:departments:${branchId}` : 'ref:departments:all';
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.departments.findMany({
          where: {
            deleted_at: null,
            ...(branchId ? { branch_id: branchId } : {}),
          },
          orderBy: { name: 'asc' },
        });
      },
      43200
    );
  }

export async function getDivisions(branchId?: string) {
    const key = branchId ? `ref:divisions:${branchId}` : 'ref:divisions:all';
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.divisions.findMany({
          where: {
            deleted_at: null,
            ...(branchId ? { branch_id: branchId } : {}),
          },
          orderBy: { name: 'asc' },
        });
      },
      43200
    );
  }

