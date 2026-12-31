import type { Request } from 'express';
import { ConflictError } from '../../../utils/http-error.js';
import { prepareRequestApproval } from '../../approval-flows/services/approval-flow.service.js';
import { startRequestApproval } from '../../approval-flows/services/approval-request-start.js';
import type { Tx } from '../../approval-flows/types/approval-flow.types.js';
import { lockRecruitmentFlow } from './recruitment-flow.js';

const MODULE = 'hiring_request';

type NewRequisition = { id: string; requisition_id: string | null; title: string; department: string | null; branch_id: string | null };

/** Starts the assigned approval flow. Without one, the requisition follows the built-in four stages. */
export async function startHiringFlow(tx: Tx, req: Request, request: NewRequisition) {
  const prepared = await prepareRequestApproval(tx, {
    module: MODULE, employeeId: req.user!.employeeId ?? null, branchId: request.branch_id, creator: req.user!.id,
  });
  if (!prepared) return;
  await startRequestApproval(tx, prepared, request.id, {
    title: `${request.requisition_id} · ${request.title}`,
    fields: [{ label: 'Position', value: request.title }, { label: 'Department', value: request.department || '-' }],
  });
}

/**
 * Refuses an edit once anyone has decided, or if it would move a requisition in a flow to another company.
 * Runs inside the edit's transaction.
 */
export async function assertHiringFlowEditable(tx: Tx, requestId: string, changesBranch: boolean) {
  const flow = await lockRecruitmentFlow(tx, MODULE, requestId);
  if (flow && (changesBranch || flow.decided)) {
    throw new ConflictError('This requisition is in an approval flow; delete it and submit a new one to change it');
  }
}
