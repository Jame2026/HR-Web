import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import { randomSuffix } from './context.js';
import type { E2EContext } from './context.js';

export async function runScenarios04(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;


    await step('Announcements', 'urgent announcement CRUD, acknowledgement, view count, and pin state persist through Prisma', async () => {
      const branch = adminAssignment?.app_roles?.branch_id
        ? { id: adminAssignment.app_roles.branch_id }
        : await prisma.branches.findFirst({ where: { deleted_at: null }, select: { id: true } });
      if (!branch) throw new Error('A branch is required for announcement persistence verification');
      const title = `E2E Announcement ${Date.now()}`;
      let announcementId: string | null = null;
      try {
        const created = await fetch(`${baseUrl}/api/v1/announcements`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({ title, content: 'Temporary database-backed announcement', category: 'event', priority: 'urgent', urgent_alert_hours: 24, pinned: false, visible_to: 'all', author_name: 'E2E', author_role: 'HR Manager', branch_id: branch.id }),
        });
        if (!created.ok) throw new Error(`Announcement create returned HTTP ${created.status}: ${(await created.text()).slice(0, 180)}`);
        const createdBody = await created.json() as any;
        announcementId = createdBody.data?.id;
        if (!announcementId) throw new Error('Announcement create did not return an ID');
        const initialAcknowledgement = await prisma.announcement_acknowledgements.findUnique({
          where: { announcement_id_user_id: { announcement_id: announcementId, user_id: adminUserId! } },
        });
        if (!initialAcknowledgement) throw new Error('Urgent announcement was not acknowledged atomically on save');

        const listed = await fetch(`${baseUrl}/api/v1/announcements?branchId=${branch.id}`, { headers: authHeaders });
        const listBody = await listed.json() as any;
        if (!listed.ok || !listBody.data?.some((row: any) => row.id === announcementId)) throw new Error('Announcement list did not return the created branch announcement');

        const view = await fetch(`${baseUrl}/api/v1/announcements/${announcementId}/view`, { method: 'POST', headers: authHeaders });
        const viewBody = await view.json() as any;
        if (!view.ok || viewBody.data?.view_count !== 1) throw new Error('Announcement view count was not incremented');
        const pin = await fetch(`${baseUrl}/api/v1/announcements/${announcementId}/pin`, { method: 'PATCH', headers: authHeaders, body: JSON.stringify({ pinned: true }) });
        if (!pin.ok) throw new Error(`Announcement pin update returned HTTP ${pin.status}`);
        const persisted = await prisma.announcements.findUnique({ where: { id: announcementId }, select: { pinned: true, view_count: true } });
        if (!persisted?.pinned || persisted.view_count !== 1) throw new Error('Announcement pin or view count did not persist');

        const acknowledged = await fetch(`${baseUrl}/api/v1/announcements/${announcementId}/acknowledge`, { method: 'POST', headers: authHeaders });
        if (!acknowledged.ok) throw new Error(`Announcement acknowledgement returned HTTP ${acknowledged.status}`);
        const remove = await fetch(`${baseUrl}/api/v1/announcements/${announcementId}`, { method: 'DELETE', headers: authHeaders });
        if (!remove.ok) throw new Error(`Announcement delete returned HTTP ${remove.status}`);
        const deleted = await prisma.announcements.findUnique({ where: { id: announcementId }, select: { deleted_at: true } });
        if (!deleted?.deleted_at) throw new Error('Announcement delete did not soft-delete the record');
      } finally {
        if (announcementId) {
          await prisma.announcement_acknowledgements.deleteMany({ where: { announcement_id: announcementId } });
          await prisma.notifications.deleteMany({ where: { source: 'announcements', entity_id: announcementId } });
          await prisma.announcements.deleteMany({ where: { id: announcementId } });
        }
      }
    });

    await step('Branches', 'branch approval-flow reads and writes are scoped and persist through Prisma', async () => {
      const branch = adminAssignment?.app_roles?.branch_id
        ? { id: adminAssignment.app_roles.branch_id, name: 'E2E Branch' }
        : await prisma.branches.findFirst({ where: { deleted_at: null }, select: { id: true, name: true } });
      if (!branch) throw new Error('A branch is required for approval-flow persistence verification');
      const original = await prisma.$queryRaw<Array<any>>`SELECT * FROM public.leave_approval_flows WHERE unit_id = ${branch.id}`;
      const payload = {
        id: `flow-${branch.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        unit_id: branch.id,
        unit_name: branch.name,
        is_site: false,
        flow_name: 'E2E Branch Approval Flow',
        steps: [{ id: 'step-e2e', flowType: 'Role', description: 'E2E Approver', step: 1, condition: '', flowTitle: 'E2E Approval', displayInPrint: false }],
        apply_to: {},
      };
      try {
        const saved = await fetch(`${baseUrl}/api/v1/reference/leave-approval-flows`, {
          method: 'PUT', headers: authHeaders, body: JSON.stringify(payload),
        });
        if (!saved.ok) throw new Error(`Approval-flow save returned HTTP ${saved.status}: ${(await saved.text()).slice(0, 180)}`);
        const persisted = await prisma.$queryRaw<Array<any>>`SELECT unit_id, unit_name, steps FROM public.leave_approval_flows WHERE unit_id = ${branch.id}`;
        if (persisted[0]?.unit_name !== branch.name || persisted[0]?.steps?.[0]?.id !== 'step-e2e') throw new Error('Approval-flow write did not persist to PostgreSQL');
        const read = await fetch(`${baseUrl}/api/v1/reference/leave-approval-flows?unitId=${branch.id}`, { headers: authHeaders });
        const readBody = await read.json() as any;
        if (!read.ok || readBody.data?.length !== 1 || readBody.data[0].unit_id !== branch.id) throw new Error('Branch-scoped approval-flow read returned the wrong data');
      } finally {
        if (original[0]) {
          await prisma.$executeRaw`UPDATE public.leave_approval_flows SET id = ${original[0].id}, unit_name = ${original[0].unit_name}, is_site = ${original[0].is_site}, flow_name = ${original[0].flow_name}, steps = ${JSON.stringify(original[0].steps)}::jsonb, apply_to = ${JSON.stringify(original[0].apply_to)}::jsonb, updated_at = ${original[0].updated_at} WHERE unit_id = ${branch.id}`;
        } else {
          await prisma.$executeRaw`DELETE FROM public.leave_approval_flows WHERE unit_id = ${branch.id}`;
        }
      }
    });

    // -------------------------------------------------------------------------
    // 5. Documents: branch-scoped Prisma persistence and CRUD
    // -------------------------------------------------------------------------
    console.log('\n▶ [5/13] Checking Documents & Folder Persistence...');
    await step('Documents', 'document folder create/list/update/delete round-trips through Prisma', async () => {
      const folderId = `e2e_folder_${Date.now()}_${randomSuffix()}`;
      const childId = `${folderId}_child`;
      const branchId = adminAssignment?.app_roles?.branch_id ?? null;
      let created = false;
      let referencedDocumentId: string | null = null;

      try {
        const create = await fetch(`${baseUrl}/api/v1/document-folders`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            id: folderId,
            name: 'E2E Document Folder',
            description: 'Temporary folder created by the E2E test',
            icon: 'ri-folder-line',
            color: 'blue',
            bg: 'bg-blue-50',
            parent_id: null,
            branch_id: branchId,
          }),
        });
        if (create.status !== 201) throw new Error(`Folder create returned HTTP ${create.status}: ${(await create.text()).slice(0, 180)}`);
        created = true;

        const listUrl = new URL(`${baseUrl}/api/v1/documents`);
        if (branchId) listUrl.searchParams.set('branchId', branchId);
        const list = await fetch(listUrl, { headers: authHeaders });
        if (!list.ok) throw new Error(`Document list returned HTTP ${list.status}`);
        const library = await list.json() as any;
        const listed = library.data?.folders?.find((folder: any) => folder.id === folderId);
        if (!listed || listed.label !== 'E2E Document Folder') throw new Error('Created folder was not returned by the database-backed library list');

        const update = await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ name: 'E2E Updated Folder', description: 'Updated by E2E', icon: 'ri-folder-line', color: 'green', bg: 'bg-green-50', parent_id: null }),
        });
        if (!update.ok) throw new Error(`Folder update returned HTTP ${update.status}: ${(await update.text()).slice(0, 180)}`);
        const updated = await update.json() as any;
        if (updated.data?.label !== 'E2E Updated Folder') throw new Error('Folder update response did not contain the persisted name');

        const child = await fetch(`${baseUrl}/api/v1/document-folders`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ id: childId, name: 'E2E Child Folder', description: null, icon: 'ri-folder-line', color: 'blue', bg: 'bg-blue-50', parent_id: folderId, branch_id: branchId }),
        });
        if (child.status !== 201) throw new Error(`Same-branch child folder returned HTTP ${child.status}: ${(await child.text()).slice(0, 180)}`);
        const cycle = await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ name: 'E2E Updated Folder', description: 'Updated by E2E', icon: 'ri-folder-line', color: 'green', bg: 'bg-green-50', parent_id: childId }),
        });
        if (cycle.status !== 409) throw new Error(`Folder cycle update returned HTTP ${cycle.status}; expected 409`);
        const deleteChild = await fetch(`${baseUrl}/api/v1/document-folders/${childId}`, { method: 'DELETE', headers: authHeaders });
        if (!deleteChild.ok) throw new Error(`Child folder cleanup returned HTTP ${deleteChild.status}`);

        const folderDocument = await fetch(`${baseUrl}/api/v1/documents`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ title: 'E2E Folder Document', category: folderId, file_type: 'pdf', visibility: 'all', branch_id: branchId }),
        });
        if (folderDocument.status !== 201) throw new Error(`Custom-folder document create returned HTTP ${folderDocument.status}: ${(await folderDocument.text()).slice(0, 180)}`);
        const folderDocumentBody = await folderDocument.json() as any;
        referencedDocumentId = folderDocumentBody.data?.id;
        if (!referencedDocumentId) throw new Error('Custom-folder document did not return a persisted document ID');
        const persistedDocument = await prisma.documents.findUnique({ where: { id: referencedDocumentId }, select: { category: true } });
        if (persistedDocument?.category !== folderId) throw new Error('Custom folder ID did not persist as the document category');

        const blockedDelete = await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, { method: 'DELETE', headers: authHeaders });
        if (blockedDelete.status !== 409) throw new Error(`Folder with a document should return 409; got ${blockedDelete.status}`);
        await prisma.documents.deleteMany({ where: { id: referencedDocumentId } });
        referencedDocumentId = null;

        const remove = await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, { method: 'DELETE', headers: authHeaders });
        if (!remove.ok) throw new Error(`Folder delete returned HTTP ${remove.status}: ${(await remove.text()).slice(0, 180)}`);
        created = false;
        const afterDelete = await fetch(listUrl, { headers: authHeaders });
        const remaining = await afterDelete.json() as any;
        if (remaining.data?.folders?.some((folder: any) => folder.id === folderId)) throw new Error('Deleted folder remained in the library list');
      } finally {
        if (created) {
          if (referencedDocumentId) await prisma.documents.deleteMany({ where: { id: referencedDocumentId } });
          await fetch(`${baseUrl}/api/v1/document-folders/${childId}`, { method: 'DELETE', headers: authHeaders }).catch(() => undefined);
          await fetch(`${baseUrl}/api/v1/document-folders/${folderId}`, { method: 'DELETE', headers: authHeaders }).catch(() => undefined);
        }
      }
    });
}
