import { prisma } from '../../../config/database.js';

export type TemplateForDate = (ymd: string) => string | null;

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

interface RosterRow {
  days: Record<string, string> | null;
  monday: string | null; tuesday: string | null; wednesday: string | null; thursday: string | null;
  friday: string | null; saturday: string | null; sunday: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
}

function asYmd(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function weekdayOf(ymd: string): number {
  return new Date(`${ymd}T00:00:00.000Z`).getUTCDay();
}
interface JsonRosterEntry {
  days: Record<string, string>;
  periods: Array<{ effective_from: string; effective_to: string | null }>;
}

async function loadJsonRosters(employeeIds: string[]): Promise<Map<string, JsonRosterEntry[]>> {
  const byEmployee = new Map<string, JsonRosterEntry[]>();
  if (!employeeIds.length) return byEmployee;
  try {
    const setting = await prisma.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
    if (!setting?.value) return byEmployee;
    const parsed = JSON.parse(setting.value);
    if (!Array.isArray(parsed)) return byEmployee;
    const wanted = new Set(employeeIds);
    for (const template of parsed) {
      if (!template || template.status === 'Disabled' || !template.days) continue;
      const assigned: string[] = Array.isArray(template.assigned_employee_ids) ? template.assigned_employee_ids : [];
      const periods: Array<{ employee_id?: string; effective_from?: string; effective_to?: string | null }> = Array.isArray(template.assignment_periods)
        ? template.assignment_periods
        : [];
      const touched = new Set<string>([
        ...assigned.filter((id) => wanted.has(id)),
        ...periods.map((p) => p?.employee_id || '').filter((id) => wanted.has(id)),
      ]);
      for (const id of touched) {
        const empPeriods = periods
          .filter((p) => p?.employee_id === id && typeof p.effective_from === 'string')
          .map((p) => ({
            effective_from: String(p.effective_from).slice(0, 10),
            effective_to: p.effective_to ? String(p.effective_to).slice(0, 10) : null,
          }));
        const list = byEmployee.get(id) ?? [];
        list.push({ days: template.days, periods: empPeriods });
        byEmployee.set(id, list);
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
          select: { employee_id: true, effective_from: true, effective_to: true },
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
          effective_from: asYmd(assignment.effective_from),
          effective_to: asYmd(assignment.effective_to),
        });
        byEmployee.set(assignment.employee_id, list);
      }
    }
  } catch {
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
    const rows = relational.get(employeeId);
    if (rows?.length) {
      const matching = rows
        .filter((row) => (!row.effective_from || row.effective_from <= ymd) && (!row.effective_to || ymd <= row.effective_to))
        .sort((a, b) => (b.effective_from ?? '').localeCompare(a.effective_from ?? ''));
      for (const row of matching) {
        const value = (row.days?.[DAY_KEYS[weekday]]
          ?? [row.sunday, row.monday, row.tuesday, row.wednesday, row.thursday, row.friday, row.saturday][weekday]
          ?? '').toString().trim();
        if (value) return value;
      }
    }
    const jsonEntries = json.get(employeeId);
    if (jsonEntries?.length) {
      const periodMatches = jsonEntries
        .flatMap((entry) => entry.periods
          .filter((p) => p.effective_from <= ymd && (!p.effective_to || ymd <= p.effective_to))
          .map((p) => ({ days: entry.days, from: p.effective_from })))
        .sort((a, b) => b.from.localeCompare(a.from));
      for (const match of periodMatches) {
        const value = (match.days[DAY_KEYS[weekday]] || '').trim();
        if (value) return value;
      }
      const hasAnyPeriods = jsonEntries.some((entry) => entry.periods.length > 0);
      if (!hasAnyPeriods) {
        for (const entry of jsonEntries) {
          const value = (entry.days[DAY_KEYS[weekday]] || '').trim();
          if (value) return value;
        }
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
