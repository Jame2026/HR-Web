import { prisma } from '../config/database.js';
import { annualLeaveRolloverService } from '../modules/leave/services/annual-leave-rollover.service.js';
import { leaveScope } from '../modules/leave/policies/leave-scope.js';

const emps = await prisma.employees.findMany({ where: { deleted_at: null }, select: { id: true } });
const ids = emps.map((e) => e.id);
console.log('employees:', ids.length);

try {
  const map = await annualLeaveRolloverService.carriedInForYear(2026, ids);
  console.log('carriedIn:', map.size);
} catch (error: any) {
  console.log('ERR carriedIn:', error?.code, String(error?.message).slice(0, 700));
}

try {
  console.log('rolledOver:', await annualLeaveRolloverService.isYearRolledOver(2025));
} catch (error: any) {
  console.log('ERR rolledOver:', error?.code, String(error?.message).slice(0, 700));
}

await prisma.$disconnect();
