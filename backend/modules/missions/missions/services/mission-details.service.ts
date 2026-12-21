import { canReadRequests } from '../../../approval-flows/services/request-access.js';
import type { Request } from 'express';
import { prisma } from '../../../../config/database.js';
import { getRequestAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { missionReadScope, canManageMission } from '../policies/mission-access.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { EMPLOYEE_SELECT, serializeMission, loadMission } from '../../../../validators/missions.validator.js';
import { redactOneEmployeePay } from '../policies/mission-pay.js';
import { findMissionApproval, findMissionTeam } from './mission-global-approval.js';
import { buildApprovalProgress, canUserViewApproval, loadReviewerProfiles } from '../../../approval-flows/services/approval-review.service.js';
import { exportApprovalReviewers } from '../../../approval-flows/services/approval-export-reviewers.js';

export async function getMission(req: Request, id: string) {
    const access = await getRequestAccess(req, 'missions');
    const extended = await canReadRequests(prisma, 'mission', access.employeeId);
    const { mission, owner } = await loadMission(id, await missionReadScope(prisma, access, req.user!.id, 'read', extended));
    const [full, approval] = await Promise.all([prisma.missions.findFirst({
      where: { id: mission.id },
      include: {
        employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
      },
    }), findMissionApproval(prisma, mission)]);
    const serialized = serializeMission(full ?? mission);
    const canReview = Boolean(approval && (extended || access.isSuperAdmin || canUserViewApproval(approval, req.user!.id)));
    const canSeeProgress = canReview || access.employeeId === owner.employeeId;
    // A teammate's record can share the main employee's approval and reporting line.
    const subject = approval && canSeeProgress && approval.employee_id && approval.employee_id !== mission.employee_id
      ? await prisma.employees.findUnique({
          where: { id: approval.employee_id },
          select: { reports_to: true, head_of_department_id: true, line_manager: true, head_of_department: true },
        })
      : full?.employees_missions_employee_idToemployees;

    // Return roster summaries after authorizing the opened record. Teammates
    // don't need access to the other members' individual mission records.
    const listedEmployeeIds = Array.isArray(serialized.team_employee_ids) ? serialized.team_employee_ids : [];
    const legacyRosterIds = new Set([mission.employee_id, ...listedEmployeeIds]);
    let teamRecords: { employee_id: string; status: string }[] = [];
    if (access.employeeId === owner.employeeId) {
      if (mission.mission_group_id) {
        teamRecords = await prisma.missions.findMany({
          where: { mission_group_id: mission.mission_group_id, deleted_at: null },
          select: { employee_id: true, status: true },
        });
      } else if (legacyRosterIds.size > 1) {
        teamRecords = (await findMissionTeam(prisma, id))
          .filter(member => !member.deleted_at && legacyRosterIds.has(member.employee_id));
      }
    }
    const teamStatus = new Map(teamRecords.map(member => [member.employee_id, member.status]));
    const employeeIds = [...new Set([...listedEmployeeIds, ...teamStatus.keys()])];

    const teamEmployees = employeeIds.length > 0
      ? await prisma.employees.findMany({
        where: { id: { in: employeeIds }, deleted_at: null },
        select: { id: true, full_name: true, display_name: true, first_name: true, last_name: true, employee_code: true, department: true, division: true, position: true, employee_level: true, avatar_url: true },
      })
      : [];

    const teamRoster = teamEmployees.flatMap(employee => {
      const status = teamStatus.get(employee.id);
      return status ? [{ employee_id: employee.id, employees: employee, status, managed_by_global_approval: Boolean(approval) }] : [];
    });

    // Resolve comments
    let comments: any[] = [];
    const commentsRow = await prisma.system_settings.findUnique({
      where: { key: `mission_comments:${id}` },
      select: { value: true },
    });
    if (commentsRow?.value) {
      try {
        const parsed = JSON.parse(commentsRow.value);
        if (Array.isArray(parsed)) comments = parsed;
      } catch {
        // ignore
      }
    }

    // Resolve approvers
    const emp = (full ?? mission).employees_missions_employee_idToemployees as any;
    let supervisorName = emp?.line_manager || '';
    let supervisorAvatar = '';
    let supervisorPosition = '';

    if (emp?.employees) {
      const sup = emp.employees;
      supervisorName = sup.full_name || sup.display_name || `${sup.first_name} ${sup.last_name}`.trim();
      supervisorAvatar = sup.avatar_url || '';
      supervisorPosition = sup.position || '';
    } else if (emp?.reports_to) {
      const sup = await prisma.employees.findUnique({
        where: { id: emp.reports_to },
        select: { first_name: true, last_name: true, display_name: true, full_name: true, avatar_url: true, position: true },
      });
      if (sup) {
        supervisorName = sup.full_name || sup.display_name || `${sup.first_name} ${sup.last_name}`.trim();
        supervisorAvatar = sup.avatar_url || '';
        supervisorPosition = sup.position || '';
      }
    }

    let hodName = emp?.head_of_department || 'Head of Department / HR';
    let hodAvatar = '';
    let hodPosition = 'HR Admin';

    if (emp?.head_of_department_id) {
      const hod = await prisma.employees.findUnique({
        where: { id: emp.head_of_department_id },
        select: { first_name: true, last_name: true, display_name: true, full_name: true, avatar_url: true, position: true },
      });
      if (hod) {
        hodName = hod.full_name || hod.display_name || `${hod.first_name} ${hod.last_name}`.trim();
        hodAvatar = hod.avatar_url || '';
        hodPosition = hod.position || 'Head of Department';
      }
    }

    return redactOneEmployeePay(req, {
      ...serialized,
      can_manage_mission: canManageMission(access, owner.branchId),
      can_comment: canManageMission(access, owner.branchId) || access.employeeId === owner.employeeId || Boolean(approval && canUserViewApproval(approval, req.user!.id)),
      team_employees: teamEmployees,
      team_roster: teamRoster,
      comments,
      ...(approval && {
        managed_by_global_approval: true,
        ...(canSeeProgress && { export_approvals: exportApprovalReviewers(approval, subject ?? undefined, false) }),
        ...(canReview
          ? { approval_instance_id: approval.id }
          : access.employeeId === owner.employeeId
            ? { approval_progress: {
                ...buildApprovalProgress(approval),
                reviewerProfiles: await loadReviewerProfiles(prisma, approval),
              } }
            : {}),
      }),
      approvers: {
        supervisor: {
          name: supervisorName,
          avatar_url: supervisorAvatar,
          position: supervisorPosition,
        },
        headOfDepartment: {
          name: hodName,
          avatar_url: hodAvatar,
          position: hodPosition,
        },
      },
    });
  }

export async function getComments(req: Request, id: string) {
    const access = await getRequestAccess(req, 'missions');
    const extended = await canReadRequests(prisma, 'mission', access.employeeId);
    await loadMission(id, await missionReadScope(prisma, access, req.user!.id, 'read', extended));

    const row = await prisma.system_settings.findUnique({
      where: { key: `mission_comments:${id}` },
      select: { value: true },
    });
    if (row?.value) {
      try {
        const parsed = JSON.parse(row.value);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // ignore
      }
    }
    return [];
  }

export async function addComment(req: Request, id: string, content: string) {
    const access = await getRequestAccess(req, 'missions');
    await loadMission(id, await missionReadScope(prisma, access, req.user!.id, 'comment'));
    if (!content?.trim()) throw new ValidationError('Comment cannot be empty');

    const settingKey = `mission_comments:${id}`;
    return prisma.$transaction(async (tx) => {
      // Ensure a row exists, then serialize concurrent append operations on it.
      await tx.system_settings.upsert({
        where: { key: settingKey },
        create: { key: settingKey, value: '[]', type: 'json' },
        update: { updated_at: new Date() },
      });
      await tx.$queryRaw`SELECT key FROM public.system_settings WHERE key = ${settingKey} FOR UPDATE`;

      const row = await tx.system_settings.findUnique({ where: { key: settingKey }, select: { value: true } });
      let comments: any[] = [];
      if (row?.value) {
        try {
          const parsed = JSON.parse(row.value);
          if (Array.isArray(parsed)) comments = parsed;
        } catch {
          // Ignore invalid legacy values; the next write repairs them as an array.
        }
      }

      let authorName = req.user?.email || 'User';
      let authorAvatar = '';
      if (req.user?.id) {
        const userEmp = await tx.employees.findFirst({
          where: {
            OR: [
              { id: req.user.id },
              ...(req.user.email ? [{ email: req.user.email }] : []),
            ],
            deleted_at: null,
          },
          select: { first_name: true, last_name: true, display_name: true, full_name: true, avatar_url: true },
        });
        if (userEmp) {
          authorName = userEmp.full_name || userEmp.display_name || `${userEmp.first_name} ${userEmp.last_name}`.trim();
          authorAvatar = userEmp.avatar_url || '';
        }
      }

      comments.push({
        id: crypto.randomUUID(),
        mission_id: id,
        user_id: req.user?.id,
        user_name: authorName,
        user_avatar: authorAvatar,
        content: content.trim(),
        created_at: new Date().toISOString(),
      });
      await tx.system_settings.update({ where: { key: settingKey }, data: { value: JSON.stringify(comments), updated_at: new Date() } });
      return comments;
    });
  }

