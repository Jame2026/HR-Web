/**
 * Public entry point of the approval engine. Each part lives in its own file:
 * - approval-assignment-matching.ts: which assignment and flow apply to an employee
 * - approval-reviewer-resolution.ts: who reviews each step
 * - approval-request-start.ts: prepare and start the approval of a new request
 * - approval-decision.ts: read the state and record approve / reject / cancel decisions
 * - approval-notifications.ts: in-app notifications for reviewers, CCs and requesters
 */
export { findMatchingApprovalAssignment } from './approval-assignment-matching.js';
export { prepareRequestApproval, startRequestApproval, type PreparedRequestApproval } from './approval-request-start.js';
export { findRequestApproval, getApprovalDecisionRole, readApprovalState, recordApprovalDecision, type ApprovalResult } from './approval-decision.js';
export type { Actor, ApprovalSummary } from './approval-flow.types.js';
export type { FlowDecision } from './approval-policy.js';
