/** Shared types for Approval Flows: modules, flows and their steps, assignments, settings and reviews. */
export type ApprovalModule = "overtime" | "time_request" | "leave" | "mission" | "asset_purchase" | "asset_repair" | "hiring_request" | "offer_letter";
export type ApprovalModuleEntry = { code: string; name: string; connected: boolean; needsDatabaseUpdate?: boolean };
export type ReviewerType = "supervisor" | "department_head" | "employee" | "role";
export type ApprovalReviewer = { type: ReviewerType; target?: string; title?: string; minimumLeaveDays?: number; displayInPrint?: boolean };
export type ApprovalStep = { number?: number; mode: "AND" | "OR" | "CC"; reviewers: ApprovalReviewer[] };
export type NumberedApprovalStep = ApprovalStep & { number: number };
export type ApprovalFlow = { id?: string; name: string; steps: ApprovalStep[]; is_active: boolean };
export type AssignmentScope = "business_units" | "sites" | "departments" | "positions" | "employee_types";
export type ApprovalAssignment = {
  id?: string; flow_id: string; module: ApprovalModule; priority: number; is_active: boolean;
} & Record<AssignmentScope, string[]>;
export type ApprovalSettings = {
  flows: ApprovalFlow[]; assignments: ApprovalAssignment[]; roles: { id: string; name: string }[]; modules: Partial<Record<ApprovalModule, string>>;
  approvalModules: ApprovalModuleEntry[];
  moduleChoices: { code: ApprovalModule; name: string; needsDatabaseUpdate?: boolean }[];
  employeeNames: Record<string, string>;
};
export type ReviewApprovalStep = { number: number; mode: ApprovalStep["mode"]; reviewers: string[]; groups?: string[][] };
export type ApprovalPreviewData = Pick<ApprovalReview, "name" | "stages"> & {
  reviewerProfiles?: ApprovalReview["reviewerProfiles"];
  reviewerRows?: { number: number; mode: ApprovalStep["mode"]; type: ReviewerType; title?: string; people: { name: string; position?: string | null }[] }[];
};
export type DisplayApprovalStep = { step: number; stageNumber: number; mode: ApprovalStep["mode"]; reviewers: string[] };
export type ApprovalStatus = "pending" | "approved" | "rejected" | "voided" | "cancelled";
export type ApprovalReview = {
  reviewerProfiles?: {
    step: number; name: string; avatar_url?: string | null; position?: string | null;
    division?: string | null; department?: string | null;
  }[];
  id: string; module: ApprovalModule; requestId: string; status: ApprovalStatus; name: string;
  summary: { title: string; employeeName?: string; fields: { label: string; value: string }[]; attachments?: { name: string; url: string }[] };
  currentStep: number | null;
  openSteps?: number[];
  stages: ReviewApprovalStep[];
  decisions: { step: number | null; action: string; remark: string; at: string; reviewer: string }[];
  canDecide: boolean; canCancel: boolean; version: number;
};
export type ApprovalProgress = Pick<ApprovalReview, "reviewerProfiles" | "name" | "status" | "currentStep" | "openSteps" | "stages"> & {
  decisions: (Omit<ApprovalReview["decisions"][number], "remark"> & { remark?: string })[];
};
