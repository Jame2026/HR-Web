import { prisma } from '../../../config/database.js';

export type TemplateForDate = (ymd: string) => string | null;

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

interface RosterRow {
  days: Record<string, string> | null;
  monday: string | null; tuesday: string | null; wednesday: string | null; thursday: string | null;
  friday: string | null; saturday: string | null; sunday: string | null;
}

function weekdayOf(ymd: string): number {
  return new Date(`${ymd}T00:00:00.000Z`).getUTCDay();
}
async function loadJsonRosters(employeeIds: string[]): Promise<Map<string, Record<string, string>>> {
  const byEmployee = new Map<string, Record<string, string>>();
  if (!employeeIds.length) return byEmployee;
  try {
    const setting = await prisma.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
    if (!setting?.value) return byEmployee;
    const parsed = JSON.parse(setting.value);
    if (!Array.isArray(parsed)) return byEmployee;
    for (const template of parsed) {
      if (!template || template.status === 'Disabled' || !template.days) continue;
      const assigned: string[] = Array.isArray(template.assigned_employee_ids) ? template.assigned_employee_ids : [];
      for (const id of assigned) {
        if (employeeIds.includes(id) && !byEmployee.has(id)) byEmployee.set(id, template.days);
      }
    }
  } catch {
  }
  return byEmployee;
}

async function loadRelationalRosters(employeeIds: string[]): Promise<Map<string, RosterRow[]>> {
  const byEmployee = new Map<string, RosterRow[]>();
  if (!employeeIds.length) return byEmployee;
  try {
    const rows = await prisma.schedule_templates.findMany({
      where: { deleted_at: null, status: { not: 'Disabled' } },
      select: {
        days: true, monday: true, tuesday: true, wednesday: true, thursday: true,
        friday: true, saturday: true, sunday: true,
        schedule_template_assignments: {
          where: { is_active: true, deleted_at: null, employee_id: { in: employeeIds } },
          select: { employee_id: true },
        },
      },
      orderBy: { updated_at: 'desc' },
    });
    for (const row of rows) {
      for (const assignment of row.schedule_template_assignments) {
        const list = byEmployee.get(assignment.employee_id) || [];
        list.push({
          days: (row.days as Record<string, string> | null) ?? null,
          monday: row.monday, tuesday: row.tuesday, wednesday: row.wednesday,
          thursday: row.thursday, friday: row.friday, saturday: row.saturday, sunday: row.sunday,
        });
        byEmployee.set(assignment.employee_id, list);
      }
    }
  } catch {
    // The lifecycle migration may not have run; JSON rosters and the default week still work.
  }
  return byEmployee;
}

export async function loadTemplateResolver(employeeIds: string[]): Promise<(employeeId: string) => TemplateForDate> {
  const [json, relational] = await Promise.all([
    loadJsonRosters(employeeIds),
    loadRelationalRosters(employeeIds),
  ]);

  return (employeeId: string): TemplateForDate => (ymd: string): string | null => {
    const weekday = weekdayOf(ymd);
    const jsonDays = json.get(employeeId);
    if (jsonDays) {
      const value = (jsonDays[DAY_KEYS[weekday]] || '').trim();
      if (value) return value;
    }
    const rows = relational.get(employeeId);
    if (rows?.length) {
      for (const row of rows) {
        const value = (row.days?.[DAY_KEYS[weekday]]
          ?? [row.sunday, row.monday, row.tuesday, row.wednesday, row.thursday, row.friday, row.saturday][weekday]
          ?? '').toString().trim();
        if (value) return value;
      }
    }
    return null;
  };
}

export async function loadHolidayDates(from: string, to: string, branchId?: string | null): Promise<Set<string>> {
  try {
    const rows = await prisma.holidays.findMany({
      where: {
        deleted_at: null,
        date: { gte: new Date(`${from}T00:00:00.000Z`), lte: new Date(`${to}T00:00:00.000Z`) },
        // A holiday with no branch applies everywhere.
        ...(branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {}),
      },
      select: { date: true },
    });
    return new Set(rows.map((row) => row.date.toISOString().slice(0, 10)));
  } catch {
    return new Set();
  }
}
