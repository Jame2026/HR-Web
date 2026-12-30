/** Per-device figures for the Devices page, read in two queries rather than per device. */
import { prisma } from '../../../../config/database.js';
import { getCambodiaDateStr } from '../../../../utils/time.js';

export async function deviceActivity(serials: string[]) {
  const dayStart = new Date(`${getCambodiaDateStr()}T00:00:00+07:00`);
  const [punches, answers] = await Promise.all([
    prisma.biometric_raw_logs.groupBy({
      by: ['device_serial'],
      where: { device_serial: { in: serials }, punch_time: { gte: dayStart }, rejected_reason: null },
      _count: { _all: true },
    }),
    prisma.biometric_device_commands.groupBy({
      by: ['device_serial'],
      where: { device_serial: { in: serials }, status: 'success' },
      _max: { completed_at: true },
    }),
  ]);
  return {
    clockIns: new Map(punches.map((row) => [row.device_serial, row._count._all])),
    answers: new Map(answers.map((row) => [row.device_serial, row._max.completed_at])),
  };
}
