import { prisma } from '../config/database.js';
import { findRequestApproval } from '../modules/approval-flows/services/approval-flow.service.js';
import { startApprovalForExistingMission } from '../modules/missions/missions/services/mission-global-approval.js';
import { LEGACY_UNAPPROVED_MISSION_STATUSES } from '../modules/missions/constants/mission-status.enums.js';

/**
 * One-time move of missions saved before every mission needed approval (status todo or in_progress,
 * no approval record; the list shows them as "No Approval"). Each one goes through its employee's
 * current mission flow, as if just filed: it becomes Pending and waits for its approvers.
 *
 * Without --apply nothing is saved: the run only reports what would happen.
 *
 *   npx tsx scripts/start-legacy-mission-approvals.ts
 *   npx tsx scripts/start-legacy-mission-approvals.ts --apply
 *   npx tsx scripts/start-legacy-mission-approvals.ts --apply --mission <uuid>
 */
class DryRunRollback extends Error {}

function parseArgs(argv: string[]) {
  const index = argv.indexOf('--mission');
  return { apply: argv.includes('--apply'), missionId: index >= 0 ? argv[index + 1] : undefined };
}

function employeeName(employee: { display_name: string | null; first_name: string | null; last_name: string | null } | null) {
  return employee?.display_name?.trim() || [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || '(unknown employee)';
}

async function main() {
  const { apply, missionId } = parseArgs(process.argv.slice(2));
  const candidates = await prisma.missions.findMany({
    where: { mission_group_id: null, deleted_at: null, status: { in: [...LEGACY_UNAPPROVED_MISSION_STATUSES] }, ...(missionId ? { id: missionId } : {}) },
    orderBy: { created_at: 'asc' },
    select: {
      id: true, title: true, created_at: true,
      employees_missions_employee_idToemployees: { select: { display_name: true, first_name: true, last_name: true } },
    },
  });
  const legacy = [];
  for (const mission of candidates) {
    if (!await findRequestApproval(prisma, 'mission', mission.id)) legacy.push(mission);
  }

  console.log(`${apply ? 'APPLY' : 'DRY RUN (add --apply to save)'}: ${legacy.length} mission(s) without approval\n`);
  const failures: string[] = [];
  let started = 0;
  for (const mission of legacy) {
    const label = `${mission.created_at.toISOString().slice(0, 10)}  ${employeeName(mission.employees_missions_employee_idToemployees)}  "${mission.title}"  ${mission.id}`;
    try {
      await prisma.$transaction(async (tx) => {
        await startApprovalForExistingMission(tx, mission.id);
        // A dry run does the full work, so it fails the same way a real run would, then rolls back.
        if (!apply) throw new DryRunRollback();
      }, { timeout: 30000 });
      started += 1;
      console.log(`  started   ${label}`);
    } catch (error) {
      if (error instanceof DryRunRollback) {
        started += 1;
        console.log(`  would start  ${label}`);
        continue;
      }
      const reason = error instanceof Error ? error.message : String(error);
      failures.push(`${label}\n      ${reason}`);
      console.log(`  SKIPPED   ${label}\n      ${reason}`);
    }
  }

  console.log(`\n${apply ? 'Started' : 'Would start'}: ${started}. Skipped: ${failures.length}.`);
  if (failures.length) {
    console.log('Skipped missions stay "No Approval". Fix the reason (assign a flow, link reviewer accounts) and run again.');
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
