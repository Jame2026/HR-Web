import type { Request } from 'express';
import { prisma } from '../../../../config/database.js';
import { ForbiddenError } from '../../../../utils/http-error.js';

const DEFAULT_MISSION_TYPES = [
  { id: "1", code: "PRO", name: "Mission in Province", remark: "The employee is on duty in other provinces.", status: "Disabled" },
  { id: "2", code: "CLO", name: "បិទហាង/Closing Store", remark: "When the finger scan machine is removed or electric cut off during closing store.", status: "Active" },
  { id: "3", code: "RDO", name: "Replace Day Off", remark: "", status: "Disabled" },
  { id: "4", code: "SP", name: "Suspension", remark: "", status: "Disabled" },
  { id: "5", code: "OBT", name: "ចុះបេសកកម្ម/Official Business Trip", remark: "", status: "Active" },
  { id: "6", code: "TRN", name: "ចូលរួមវគ្គបណ្តុះបណ្តាល/Training", remark: "The employee is attending training where there is no finger scan.", status: "Active" },
  { id: "7", code: "MTG", name: "ចូលរួមកិច្ចប្រជុំ/Meeting", remark: "The employee is attending a meeting where there is no finger scan.", status: "Active" },
  { id: "8", code: "SVY", name: "ចុះប្រមូលទិន្នន័យ/Survey", remark: "The employee is on a mission to conduct a survey.", status: "Active" },
  { id: "9", code: "ENT", name: "ចូលរួមព្រឹត្តិការណ៍របស់ក្រុមហ៊ុន/Company Event", remark: "The employee is attending a company event where there is no finger scan.", status: "Active" },
  { id: "10", code: "NSO", name: "ហាងទើបបើកថ្មី/New Store Opening", remark: "", status: "Active" },
];

export async function getMissionTypes() {
    const row = await prisma.system_settings.findUnique({
      where: { key: 'mission_types' },
      select: { value: true },
    });
    if (row?.value) {
      try {
        const parsed = JSON.parse(row.value);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        /* ignore */
      }
    }
    const defaultJson = JSON.stringify(DEFAULT_MISSION_TYPES);
    await prisma.system_settings.upsert({
      where: { key: 'mission_types' },
      create: { key: 'mission_types', value: defaultJson, type: 'json' },
      update: {},
    });
    return DEFAULT_MISSION_TYPES;
  }

export async function saveMissionTypes(req: Request, types: unknown[]) {
    if (!req.user?.id) throw new ForbiddenError('Authentication required');
    const assignment = await prisma.user_role_assignments.findFirst({
      where: {
        deleted_at: null,
        OR: [
          { user_id: req.user.id },
          ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
        ],
      },
      select: { app_roles: { select: { is_admin: true } } },
      orderBy: { updated_at: 'desc' },
    });
    if (!assignment?.app_roles?.is_admin) throw new ForbiddenError('Only administrators can change mission types');
    const val = JSON.stringify(types);
    await prisma.system_settings.upsert({
      where: { key: 'mission_types' },
      create: { key: 'mission_types', value: val, type: 'json' },
      update: { value: val, updated_at: new Date() },
    });
    return types;
  }

