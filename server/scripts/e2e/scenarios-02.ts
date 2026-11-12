import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import type { E2EContext } from './context.js';

export async function runScenarios02(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;


    await step('Profile', 'auth profile metadata and password changes persist atomically with session revocation', async () => {
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const userId = crypto.randomUUID();
      const email = `e2e_auth_profile_${suffix}@example.test`;
      const initialPassword = `Initial-${suffix}-pw`;
      const changedPassword = `Changed-${suffix}-pw`;
      const finalPassword = `Final-${suffix}-pw`;
      const originalMetadata = { e2e_original: 'preserve-me' };
      try {
        await prisma.users.create({
          data: {
            id: userId, aud: 'authenticated', role: 'authenticated', email,
            encrypted_password: await bcrypt.hash(initialPassword, 10),
            email_confirmed_at: new Date(), raw_user_meta_data: originalMetadata,
          },
        });
        const currentSession = await tokenService.createSession({ id: userId, email }, 'E2E-Profile-Current-Session', '127.0.0.1');
        const otherSession = await tokenService.createSession({ id: userId, email }, 'E2E-Profile-Other-Session', '127.0.0.1');
        const headers = { ...authHeaders, Authorization: `Bearer ${currentSession.accessToken}` };

        const metadataResponse = await fetch(`${baseUrl}/api/v1/auth/me`, {
          method: 'PATCH', headers,
          body: JSON.stringify({ metadata: { display_name: 'E2E Profile User', e2e_marker: suffix } }),
        });
        if (!metadataResponse.ok) throw new Error(`Profile metadata update returned HTTP ${metadataResponse.status}`);
        const metadata = await prisma.users.findUnique({ where: { id: userId }, select: { raw_user_meta_data: true } });
        const savedMetadata = metadata?.raw_user_meta_data as Record<string, unknown> | null;
        if (savedMetadata?.e2e_original !== 'preserve-me' || savedMetadata.e2e_marker !== suffix) {
          throw new Error('Profile metadata update did not merge the submitted values with existing metadata');
        }

        const changed = await fetch(`${baseUrl}/api/v1/auth/change-password`, {
          method: 'POST', headers,
          body: JSON.stringify({ currentPassword: initialPassword, newPassword: changedPassword }),
        });
        if (!changed.ok) throw new Error(`Password change returned HTTP ${changed.status}: ${(await changed.text()).slice(0, 180)}`);
        const [changedUser, revokedOtherSession, activeCurrentSession] = await Promise.all([
          prisma.users.findUnique({ where: { id: userId }, select: { encrypted_password: true } }),
          prisma.user_sessions.findUnique({ where: { id: otherSession.sessionId }, select: { revoked_at: true } }),
          prisma.user_sessions.findUnique({ where: { id: currentSession.sessionId }, select: { revoked_at: true } }),
        ]);
        if (!changedUser?.encrypted_password || !await bcrypt.compare(changedPassword, changedUser.encrypted_password)) throw new Error('Changed password hash was not persisted');
        if (!revokedOtherSession?.revoked_at || activeCurrentSession?.revoked_at) throw new Error('Password change did not revoke only the other active session');

        const updated = await fetch(`${baseUrl}/api/v1/auth/update-password`, {
          method: 'POST', headers,
          body: JSON.stringify({ currentPassword: changedPassword, newPassword: finalPassword }),
        });
        if (!updated.ok) throw new Error(`Password update returned HTTP ${updated.status}: ${(await updated.text()).slice(0, 180)}`);
        const finalUser = await prisma.users.findUnique({ where: { id: userId }, select: { encrypted_password: true } });
        if (!finalUser?.encrypted_password || !await bcrypt.compare(finalPassword, finalUser.encrypted_password)) throw new Error('Self-service password update did not persist the final hash');
      } finally {
        await prisma.user_sessions.deleteMany({ where: { user_id: userId } });
        await prisma.users.deleteMany({ where: { id: userId } });
      }
    });

    await step('Profile', 'PATCH /api/v1/employees/:id persists profile name and linked account display name atomically', async () => {
      const email = `e2e_profile_${Date.now()}_${Math.random().toString(36).slice(2, 7)}@example.test`;
      let employeeId: string | null = null;
      let assignmentId: bigint | null = null;
      try {
        const employee = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Before', email, branch_id: adminAssignment?.app_roles?.branch_id ?? null },
          select: { id: true },
        });
        employeeId = employee.id;
        const assignment = await prisma.user_role_assignments.create({
          data: { email, display_name: 'E2E Before', role_id: adminAssignment?.role_id ?? null },
          select: { id: true },
        });
        assignmentId = assignment.id;

        const response = await fetch(`${baseUrl}/api/v1/employees/${employee.id}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ first_name: 'E2E', last_name: 'After' }),
        });
        if (!response.ok) throw new Error(`Employee update returned HTTP ${response.status}: ${(await response.text()).slice(0, 180)}`);
        const [updatedEmployee, updatedAssignment] = await Promise.all([
          prisma.employees.findUnique({ where: { id: employee.id }, select: { first_name: true, last_name: true } }),
          prisma.user_role_assignments.findUnique({ where: { id: assignment.id }, select: { display_name: true } }),
        ]);
        if (updatedEmployee?.last_name !== 'After' || updatedAssignment?.display_name !== 'After E2E') {
          throw new Error('Employee and linked account profile values were not both persisted');
        }
      } finally {
        if (employeeId) await prisma.audit_logs.deleteMany({ where: { entity_id: employeeId } });
        if (assignmentId) await prisma.user_role_assignments.deleteMany({ where: { id: assignmentId } });
        if (employeeId) await prisma.employees.deleteMany({ where: { id: employeeId } });
      }
    });

    await step('Profile', 'professional profile edits synchronize linked candidates atomically', async () => {
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const candidateCode = `E2E_CANDIDATE_${suffix}`;
      let candidateId: string | null = null;
      let employeeId: string | null = null;
      let orphanEmployeeId: string | null = null;
      try {
        const candidate = await prisma.candidates.create({
          data: { full_name: 'E2E Candidate Before', email: `e2e_candidate_${suffix}@example.test`, stage: 'cv_received', candidate_code: candidateCode },
          select: { id: true },
        });
        candidateId = candidate.id;
        const employee = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Profile Sync', email: `e2e_sync_${suffix}@example.test`, candidate_id: candidate.id, candidate_code: candidateCode, branch_id: adminAssignment?.app_roles?.branch_id ?? null },
          select: { id: true },
        });
        employeeId = employee.id;
        const synced = await fetch(`${baseUrl}/api/v1/employees/${employee.id}`, {
          method: 'PATCH', headers: authHeaders,
          body: JSON.stringify({ education: 'Updated education', candidateProfile: { education: 'Updated education', skills: ['SQL', 'Testing'] } }),
        });
        if (!synced.ok) throw new Error(`Atomic profile sync returned HTTP ${synced.status}: ${(await synced.text()).slice(0, 180)}`);
        const [savedEmployee, savedCandidate] = await Promise.all([
          prisma.employees.findUnique({ where: { id: employee.id }, select: { education: true } }),
          prisma.candidates.findUnique({ where: { id: candidate.id }, select: { education: true, skills: true } }),
        ]);
        if (savedEmployee?.education !== 'Updated education' || savedCandidate?.education !== 'Updated education'
          || !savedCandidate.skills.includes('SQL')) throw new Error('Employee and candidate profiles did not both persist the update');

        const orphan = await prisma.employees.create({
          data: { first_name: 'E2E', last_name: 'Orphan Profile', email: `e2e_orphan_${suffix}@example.test`, candidate_code: `MISSING_${suffix}`, branch_id: adminAssignment?.app_roles?.branch_id ?? null },
          select: { id: true },
        });
        orphanEmployeeId = orphan.id;
        const rejected = await fetch(`${baseUrl}/api/v1/employees/${orphan.id}`, {
          method: 'PATCH', headers: authHeaders,
          body: JSON.stringify({ education: 'Must rollback', candidateProfile: { education: 'Must rollback' } }),
        });
        if (rejected.status !== 404) throw new Error(`Missing linked candidate should return 404; got ${rejected.status}`);
        const unchanged = await prisma.employees.findUnique({ where: { id: orphan.id }, select: { education: true } });
        if (unchanged?.education === 'Must rollback') throw new Error('Employee update was not rolled back after linked candidate failure');
      } finally {
        const employeeIds = [employeeId, orphanEmployeeId].filter((id): id is string => Boolean(id));
        if (employeeIds.length) await prisma.audit_logs.deleteMany({ where: { entity_id: { in: employeeIds } } });
        if (candidateId) await prisma.audit_logs.deleteMany({ where: { entity_id: candidateId } });
        if (employeeIds.length) await prisma.employees.deleteMany({ where: { id: { in: employeeIds } } });
        if (candidateId) await prisma.candidates.deleteMany({ where: { id: candidateId } });
      }
    });
}
