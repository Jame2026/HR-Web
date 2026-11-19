import { prisma } from '../../../../config/database.js';
import { cacheService } from '../../../../services/cache.service.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { Prisma } from '@prisma/client';

export async function updateBranchProfile(branchId: string, profile: Record<string, unknown>) {
    const { is_biometrics_enabled, ...branchData } = profile;
    const result = await prisma.$transaction(async (tx) => {
      const branch = await tx.branches.update({ where: { id: branchId }, data: branchData as Prisma.branchesUncheckedUpdateInput });
      await tx.system_settings.upsert({
        where: { key: `bu_profile_${branchId}` },
        create: { key: `bu_profile_${branchId}`, value: JSON.stringify(profile), type: 'json' },
        update: { value: JSON.stringify(profile), updated_at: new Date() },
      });
      return { ...branch, is_biometrics_enabled: Boolean(is_biometrics_enabled) };
    });
    cacheService.invalidatePrefix('ref:');
    cacheService.invalidatePrefix('http:');
    return result;
  }

export async function saveBranchWorkingHours(branchId: string, input: Record<string, unknown>) {
    const timeFields = [
      'work_start_time', 'work_end_time', 'break_start_time', 'break_end_time',
      'morning_check_in_start', 'morning_check_in_end', 'morning_check_out_start', 'morning_check_out_end',
      'afternoon_check_in_start', 'afternoon_check_in_end', 'afternoon_check_out_start', 'afternoon_check_out_end',
    ];
    const data: Record<string, unknown> = {};
    for (const key of timeFields) {
      const value = input[key];
      if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) throw new ValidationError(`Invalid time value for ${key}`);
      const [hours, minutes, seconds = '00'] = value.split(':');
      data[key] = new Date(`1970-01-01T${hours}:${minutes}:${seconds}.000Z`);
    }
    for (const key of ['late_grace_minutes', 'early_leave_grace_minutes']) {
      const value = input[key];
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 1440) throw new ValidationError(`Invalid minute value for ${key}`);
      data[key] = value;
    }
    if (typeof input.is_four_punch_enabled !== 'boolean') throw new ValidationError('is_four_punch_enabled must be boolean');
    data.is_four_punch_enabled = input.is_four_punch_enabled;
    const autoTime = input.auto_checkout_time;
    if (typeof autoTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(autoTime)) throw new ValidationError('Invalid auto_checkout_time');
    if (typeof input.is_auto_checkout_enabled !== 'boolean') throw new ValidationError('is_auto_checkout_enabled must be boolean');

    await prisma.$transaction(async (tx) => {
      await tx.branches.update({ where: { id: branchId }, data: data as Prisma.branchesUncheckedUpdateInput });
      await tx.work_locations.updateMany({ where: { branch_id: branchId, deleted_at: null }, data: data as Prisma.work_locationsUncheckedUpdateManyInput });
      const entries = [
        { key: `bu_four_punch_${branchId}`, value: String(input.is_four_punch_enabled) },
        { key: `bu_auto_checkout_time_${branchId}`, value: autoTime },
        { key: `bu_auto_checkout_enabled_${branchId}`, value: String(input.is_auto_checkout_enabled) },
      ];
      for (const entry of entries) {
        await tx.system_settings.upsert({ where: { key: entry.key }, create: { ...entry, type: 'string' }, update: { value: entry.value, updated_at: new Date() } });
      }
    });
    cacheService.invalidatePrefix('ref:');
    cacheService.invalidatePrefix('http:');
    return { branchId, updatedWorkLocations: true };
  }

function parseScheduleSetting(key: string, value: unknown, timeFields: Set<string>, numberFields: Set<string>) {
    if (timeFields.has(key)) {
      if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) throw new ValidationError(`Invalid time value for ${key}`);
      const [hours, minutes, seconds = '00'] = value.split(':');
      return new Date(`1970-01-01T${hours}:${minutes}:${seconds}.000Z`);
    }
    if (numberFields.has(key)) {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 1440) throw new ValidationError(`Invalid minute value for ${key}`);
      return value;
    }
    if (typeof value !== 'boolean') throw new ValidationError(`Invalid boolean value for ${key}`);
    return value;
  }

export async function updateScheduleSettings(scope: 'branch' | 'work-location', id: string, settings: Record<string, unknown>) {
    const timeFields = new Set([
      'work_start_time', 'work_end_time', 'break_start_time', 'break_end_time',
      'morning_check_in_start', 'morning_check_in_end', 'morning_check_out_start', 'morning_check_out_end',
      'afternoon_check_in_start', 'afternoon_check_in_end', 'afternoon_check_out_start', 'afternoon_check_out_end',
    ]);
    const numberFields = new Set(['late_grace_minutes', 'early_leave_grace_minutes']);
    const booleanFields = new Set(['is_four_punch_enabled']);
    const allowed = new Set([...timeFields, ...numberFields, ...booleanFields]);
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(settings)) {
      if (!allowed.has(key)) throw new ValidationError(`Unsupported ${scope} schedule setting: ${key}`);
      data[key] = parseScheduleSetting(key, value, timeFields, numberFields);
    }
    if (!Object.keys(data).length) throw new ValidationError('At least one schedule setting is required');
    const updated = scope === 'branch'
      ? await prisma.branches.update({ where: { id }, data })
      : await prisma.work_locations.update({ where: { id }, data });
    cacheService.invalidatePrefix('ref:');
    cacheService.invalidatePrefix('http:');
    return updated;
  }

export async function getWorkScheduleSettings() {
    const keys = [
      'working_days', 'work_start_time', 'work_end_time',
      'saturday_start_time', 'saturday_end_time', 'break_start_time', 'break_end_time',
      'late_grace_minutes', 'early_leave_grace_minutes', 'checkout_reminder_minutes', 'timezone',
      'auto_checkout_alert_distances',
    ];
    const rows = await prisma.system_settings.findMany({
      where: { OR: [
        { key: { in: keys } },
        { key: { startsWith: 'bu_auto_checkout_enabled_' } },
        { key: { startsWith: 'bu_auto_checkout_time_' } },
        { key: { startsWith: 'bu_auto_checkout_alert_distances_' } },
        { key: { startsWith: 'site_auto_checkout_alert_distances_' } },
        { key: { startsWith: 'bu_four_punch_' } },
      ] },
      select: { key: true, value: true },
    });
    return rows.map((row) => ({ key: row.key, value: row.value ?? '' }));
  }
