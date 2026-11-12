export type CanonicalNotificationEvent =
  | "requisition_submitted"
  | "approval_pending"
  | "revision_requested"
  | "rejected"
  | "candidate_shortlisted"
  | "cv_review_required"
  | "interview_scheduled"
  | "interview_feedback_overdue"
  | "candidate_selected"
  | "salary_approval_required"
  | "offer_approved"
  | "offer_accepted"
  | "document_missing"
  | "contract_ready"
  | "contract_approved"
  | "sla_exceeded";

export interface EventConfig {
  label: string;
  emoji: string;
  icon: string;
  defaultType: "info" | "warning" | "success" | "error";
  defaultButtonText: string;
}

export const CANONICAL_EVENTS: Record<CanonicalNotificationEvent, EventConfig> = {
  requisition_submitted: {
    label: "Requisition Submitted",
    emoji: "📋",
    icon: "ri-file-add-line",
    defaultType: "info",
    defaultButtonText: "Review Requisition",
  },
  approval_pending: {
    label: "Approval Pending",
    emoji: "⏳",
    icon: "ri-time-line",
    defaultType: "warning",
    defaultButtonText: "Review & Approve",
  },
  revision_requested: {
    label: "Revision Requested",
    emoji: "🔄",
    icon: "ri-edit-line",
    defaultType: "warning",
    defaultButtonText: "View Revision Request",
  },
  rejected: {
    label: "Rejected",
    emoji: "❌",
    icon: "ri-close-circle-line",
    defaultType: "error",
    defaultButtonText: "View Details",
  },
  candidate_shortlisted: {
    label: "Candidate Shortlisted",
    emoji: "⭐",
    icon: "ri-star-line",
    defaultType: "success",
    defaultButtonText: "View Candidate Profile",
  },
  cv_review_required: {
    label: "CV Review Required",
    emoji: "📑",
    icon: "ri-file-user-line",
    defaultType: "info",
    defaultButtonText: "Screen Candidate CV",
  },
  interview_scheduled: {
    label: "Interview Scheduled",
    emoji: "🗓️",
    icon: "ri-calendar-event-line",
    defaultType: "info",
    defaultButtonText: "View Interview Schedule",
  },
  interview_feedback_overdue: {
    label: "Interview Feedback Overdue",
    emoji: "⏰",
    icon: "ri-alarm-warning-line",
    defaultType: "warning",
    defaultButtonText: "Submit Interview Scorecard",
  },
  candidate_selected: {
    label: "Candidate Selected",
    emoji: "🎯",
    icon: "ri-user-star-line",
    defaultType: "success",
    defaultButtonText: "Proceed with Candidate",
  },
  salary_approval_required: {
    label: "Salary Approval Required",
    emoji: "💰",
    icon: "ri-money-dollar-circle-line",
    defaultType: "warning",
    defaultButtonText: "Review Salary Package",
  },
  offer_approved: {
    label: "Offer Approved",
    emoji: "🏢",
    icon: "ri-checkbox-circle-line",
    defaultType: "success",
    defaultButtonText: "View Approved Offer",
  },
  offer_accepted: {
    label: "Offer Accepted",
    emoji: "🎉",
    icon: "ri-gift-line",
    defaultType: "success",
    defaultButtonText: "Start Onboarding",
  },
  document_missing: {
    label: "Document Missing",
    emoji: "⚠️",
    icon: "ri-alert-line",
    defaultType: "warning",
    defaultButtonText: "Request Documents",
  },
  contract_ready: {
    label: "Contract Ready",
    emoji: "📜",
    icon: "ri-file-text-line",
    defaultType: "info",
    defaultButtonText: "Review Contract Draft",
  },
  contract_approved: {
    label: "Contract Approved",
    emoji: "👑",
    icon: "ri-shield-check-line",
    defaultType: "success",
    defaultButtonText: "Issue for Signature",
  },
  sla_exceeded: {
    label: "SLA Exceeded",
    emoji: "🚨",
    icon: "ri-error-warning-fill",
    defaultType: "error",
    defaultButtonText: "Investigate Delay",
  },
};

