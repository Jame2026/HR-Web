import { prisma } from '../../../config/database.js';
import { MissionStatus } from '../../missions/constants/mission-status.enums.js';

/** One employee's mission on one day, for the attendance Status column (like a leave day). */
export interface MissionDayEntry {
  employeeId: string;
  date: string;
  missionId: string;
  /** Tag shown in the Status column: always OBT for a mission. */
  typeCode: string;
  typeName: string;
  title: string;
  /** Approved (also a super admin's Record) or still waiting for approval. */
  status: 'approved' | 'pending';
  missionFor: string;
  fromTime: string | null;
  toTime: string | null;
}

const SHOWN_STATUSES: Record<string, MissionDayEntry['status']> = {
  [MissionStatus.Approved]: 'approved',
  [MissionStatus.Record]: 'approved',
};

const ymd = (value: Date) => value.toISOString().slice(0, 10);

/** Every mission shows as OBT (Official Business Trip) in attendance, whatever its type, as in the old report. */
const MISSION_TAG = 'OBT';

/**
 * Every day in [from, to] that each employee spends on an approved mission (a super admin's Record counts as
 * approved). Pending, rejected and deleted missions are left out. When two missions share a day, the earliest
 * saved one is shown.
 */
export async function loadMissionDays(options: { employeeIds: string[]; from?: string; to?: string }): Promise<MissionDayEntry[]> {
  const { employeeIds, from, to } = options;
  if (!employeeIds.length || !from || !to || to < from) return [];
  const missions = await prisma.missions.findMany({
    where: {
      deleted_at: null,
      employee_id: { in: employeeIds },
      status: { in: Object.keys(SHOWN_STATUSES) },
      from_date: { lte: new Date(`${to}T00:00:00.000Z`) },
      to_date: { gte: new Date(`${from}T00:00:00.000Z`) },
    },
    select: {
      id: true, employee_id: true, title: true, mission_type: true, mission_for: true, status: true,
      from_date: true, to_date: true, from_time: true, to_time: true,
    },
    orderBy: { created_at: 'asc' },
  });
  if (!missions.length) return [];
  const byDay = new Map<string, MissionDayEntry>();
  for (const mission of missions) {
    const status = SHOWN_STATUSES[mission.status];
    const typeName = mission.mission_type || 'Mission';
    const start = ymd(mission.from_date) < from ? from : ymd(mission.from_date);
    const end = ymd(mission.to_date) > to ? to : ymd(mission.to_date);
    for (let day = new Date(`${start}T00:00:00.000Z`); ymd(day) <= end; day.setUTCDate(day.getUTCDate() + 1)) {
      const date = ymd(day);
      const key = `${mission.employee_id}_${date}`;
      const existing = byDay.get(key);
      if (existing) continue;
      byDay.set(key, {
        employeeId: mission.employee_id, date, missionId: mission.id,
        typeCode: MISSION_TAG, typeName, title: mission.title, status,
        missionFor: mission.mission_for, fromTime: mission.from_time, toTime: mission.to_time,
      });
    }
  }
  return [...byDay.values()];
}
