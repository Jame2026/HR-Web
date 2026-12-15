import { prisma } from '../../../../config/database.js';
import { cacheService } from '../../../../services/cache.service.js';
import { readTypePolicyConfigs } from '../../../leave/policies/leave-type-policy-config.js';

export async function getLeaveTypes() {
    return cacheService.getOrSet(
      'ref:leave_types',
      async () => {
        const rows = await prisma.leave_types.findMany({
          where: { is_active: true },
          orderBy: { name: 'asc' },
        });
        const configs = await readTypePolicyConfigs(rows.map((row) => ({ id: row.id, code: row.code })));
        return rows.map((row) => ({
          ...row,
          rate: Number(row.rate),
          policy_config: configs.get(row.id),
        }));
      },
      86400
    );
  }
export async function deleteLeaveType(id: string) { return prisma.leave_types.update({ where: { id }, data: { is_active: false } }); }
export async function getLeaveApprovalFlows(unitId?: string) {
    if (unitId) return prisma.$queryRaw`SELECT * FROM public.leave_approval_flows WHERE unit_id = ${unitId} ORDER BY unit_name`;
    return prisma.$queryRaw`SELECT * FROM public.leave_approval_flows ORDER BY unit_name`;
  }
export async function upsertLeaveApprovalFlow(data: any) { return prisma.$queryRawUnsafe('INSERT INTO public.leave_approval_flows (id,unit_id,unit_name,is_site,flow_name,steps,apply_to,updated_at) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,now()) ON CONFLICT (unit_id) DO UPDATE SET unit_name=EXCLUDED.unit_name,is_site=EXCLUDED.is_site,flow_name=EXCLUDED.flow_name,steps=EXCLUDED.steps,apply_to=EXCLUDED.apply_to,updated_at=now() RETURNING *', data.id, data.unit_id, data.unit_name, data.is_site ?? false, data.flow_name ?? '', JSON.stringify(data.steps || []), JSON.stringify(data.apply_to || {})); }
export async function getLeaveApprovalGroups() { return prisma.$queryRawUnsafe('SELECT * FROM public.leave_approval_groups ORDER BY sort_order'); }
export async function upsertLeaveApprovalGroup(data: any) { return prisma.$queryRawUnsafe('INSERT INTO public.leave_approval_groups (id,flow_name,sort_order,business_units,sites,departments,positions,employee_types,steps,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,now()) ON CONFLICT (id) DO UPDATE SET flow_name=EXCLUDED.flow_name,sort_order=EXCLUDED.sort_order,business_units=EXCLUDED.business_units,sites=EXCLUDED.sites,departments=EXCLUDED.departments,positions=EXCLUDED.positions,employee_types=EXCLUDED.employee_types,steps=EXCLUDED.steps,updated_at=now() RETURNING *', data.id, data.flow_name, data.sort_order ?? 15, data.business_units || [], data.sites || [], data.departments || [], data.positions || [], data.employee_types || [], JSON.stringify(data.steps || [])); }
export async function deleteLeaveApprovalGroup(id: string) { return prisma.$executeRawUnsafe('DELETE FROM public.leave_approval_groups WHERE id = $1', id); }

