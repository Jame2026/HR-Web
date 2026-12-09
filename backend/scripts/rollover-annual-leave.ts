import { prisma } from '../config/database.js';
import {
  AL_TIME_ZONE,
  currentLeaveYear,
  todayInLeaveTimeZone,
} from '../modules/leave/services/annual-leave-carry-forward.js';
import { annualLeaveRolloverService } from '../modules/leave/services/annual-leave-rollover.service.js';

/**
 * Rolls the previous leave year forward. The year boundary is Asia/Phnom_Penh, so the job is
 * meant to run on 1 January local time; `--year` overrides the derived year for a manual backfill.
 *
 *   npx tsx scripts/rollover-annual-leave.ts
 *   npx tsx scripts/rollover-annual-leave.ts --year 2025
 *   npx tsx scripts/rollover-annual-leave.ts --year 2025 --employee <uuid>
 *   npx tsx scripts/rollover-annual-leave.ts --year 2025 --dry-run
 */
interface RunOptions {
  fromYear: number;
  employeeId?: string;
  dryRun: boolean;
}

function parseArgs(argv: string[]): RunOptions {
  const valueOf = (flag: string) => {
    const index = argv.indexOf(flag);
    return index >= 0 ? argv[index + 1] : undefined;
  };
  const yearArg = Number(valueOf('--year'));
  // On 1 January the year that just ended is the previous calendar year.
  const defaultYear = currentLeaveYear() - 1;
  return {
    fromYear: Number.isInteger(yearArg) && yearArg >= 1900 ? yearArg : defaultYear,
    employeeId: valueOf('--employee'),
    dryRun: argv.includes('--dry-run'),
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log(`annual leave rollover — today ${todayInLeaveTimeZone()} (${AL_TIME_ZONE})`);
  console.log(`  fromYear=${options.fromYear} toYear=${options.fromYear + 1} dryRun=${options.dryRun}`);

  if (options.dryRun) {
    const preview = await annualLeaveRolloverService.previewRollover(options.fromYear, options.employeeId);
    console.log(`\n${preview.considered} employee(s) considered, ${preview.totalCarried} day(s) would carry:`);
    for (const entry of preview.tally) console.log(`  ${String(entry.count).padStart(5)}  ${entry.label}`);
    return;
  }

  const summary = await annualLeaveRolloverService.rolloverAnnualLeave(options.fromYear, {
    employeeId: options.employeeId,
    processedBy: 'annual-leave-rollover-script',
  });

  console.log(`\nprocessed=${summary.processed.length} skipped=${summary.skipped.length}`);
  console.log(`carried=${summary.totalCarried} forfeited=${summary.totalForfeited}`);
  const skipTally = new Map<string, number>();
  for (const row of summary.skipped) skipTally.set(row.reason, (skipTally.get(row.reason) ?? 0) + 1);
  for (const [reason, count] of skipTally) console.log(`  skipped ${String(count).padStart(5)}  ${reason}`);
}

main()
  .catch((error) => {
    console.error('rollover failed:', (error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
