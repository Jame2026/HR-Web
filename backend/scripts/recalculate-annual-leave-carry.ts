import { prisma } from '../config/database.js';
import { annualLeaveRolloverRepository } from '../modules/leave/repositories/annual-leave-rollover.repository.js';
import { currentLeaveYear } from '../modules/leave/services/annual-leave-carry-forward.js';
import { annualLeaveRolloverService } from '../modules/leave/services/annual-leave-rollover.service.js';

interface StoredCarry {
  employee_id: string;
  code: string | null;
  name: string;
  balance: number;
  carried: number;
}

function parseArgs(argv: string[]) {
  const yearIndex = argv.indexOf('--year');
  const fromYear = yearIndex >= 0 ? Number(argv[yearIndex + 1]) : currentLeaveYear() - 1;
  if (!Number.isInteger(fromYear) || fromYear < 1900) throw new Error('Use --year with a year such as 2025');
  return { fromYear, apply: argv.includes('--apply') };
}

async function main() {
  const { fromYear, apply } = parseArgs(process.argv.slice(2));
  const [stored, employees] = await Promise.all([
    prisma.$queryRaw<StoredCarry[]>`
      SELECT c.employee_id, e.employee_code AS code,
             COALESCE(NULLIF(e.display_name, ''), concat_ws(' ', e.first_name, e.last_name)) AS name,
             c.year_end_balance::float AS balance, c.carried_days::float AS carried
        FROM public.al_carry_forwards c
        JOIN public.employees e ON e.id = c.employee_id
       WHERE c.from_year = ${fromYear}::int
       ORDER BY e.employee_code`,
    annualLeaveRolloverRepository.yearEndEmployees(fromYear),
  ]);
  const policy = await annualLeaveRolloverService.loadAnnualPolicy();
  const byId = new Map(employees.map((row) => [row.id, row]));

  const rows = stored.map((row) => {
    const employee = byId.get(row.employee_id);
    const planned = employee ? annualLeaveRolloverService.planEmployee(employee, fromYear, policy) : 'deleted';
    return { row, planned };
  });
  const changed = rows.filter(
    ({ row, planned }) =>
      typeof planned !== 'string' && (planned.carried !== row.carried || planned.yearEndBalance !== row.balance),
  );

  console.log(`${apply ? 'APPLY' : 'DRY RUN'}: annual leave carried from ${fromYear} to ${fromYear + 1}`);
  console.table(
    rows.map(({ row, planned }) => ({
      employee: `${row.code ?? '-'} ${row.name}`,
      'old balance': row.balance,
      'new balance': typeof planned === 'string' ? `not changed (${planned})` : planned.yearEndBalance,
      'old carried': row.carried,
      'new carried': typeof planned === 'string' ? row.carried : planned.carried,
    })),
  );
  console.log(`${rows.length} stored row(s), ${changed.length} would change`);
  if (!apply) {
    console.log('Nothing was written.');
    return;
  }

  for (const { row, planned } of changed) {
    if (typeof planned === 'string') continue;
    await annualLeaveRolloverService.rolloverAnnualLeave(fromYear, {
      employeeId: row.employee_id,
      processedBy: 'annual-leave-recalculation',
    });
    await prisma.audit_logs.create({
      data: {
        module: 'leave',
        action: 'updated',
        entity_type: 'annual_leave_carry_forward',
        entity_id: row.employee_id,
        actor_name: 'System correction',
        actor_role: 'System',
        description: `Recalculated annual leave carried from ${fromYear}`,
        metadata: {
          previous_balance: row.balance,
          balance: planned.yearEndBalance,
          previous_carried: row.carried,
          carried: planned.carried,
        },
      },
    });
  }
  console.log(`${changed.length} row(s) updated`);
}

main()
  .catch((error) => {
    console.error('recalculation failed:', (error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
