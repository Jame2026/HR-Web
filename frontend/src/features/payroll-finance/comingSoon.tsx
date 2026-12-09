import { ModuleComingSoon } from "@/shared/components/ui/ModuleComingSoon";

/**
 * Payroll and Pay Approval are intentionally unpublished for now.
 * The real pages stay in the codebase but are no longer routed; direct links
 * land here so nobody reaches the unfinished UI.
 */
export function PayrollComingSoon() {
  return (
    <ModuleComingSoon
      icon="ri-money-dollar-circle-line"
      titleKey="Payroll Management"
      descriptionKey="Manage employee compensations, bonuses, statutory deductions, and branch payroll policies."
      backTo="/dashboard"
      backLabelKey="Back to Dashboard"
    />
  );
}

export function PayrollApprovalComingSoon() {
  return (
    <ModuleComingSoon
      icon="ri-file-check-line"
      titleKey="Payroll Approval"
      descriptionKey="Multi-stage payroll verification and disbursement."
      backTo="/dashboard"
      backLabelKey="Back to Dashboard"
    />
  );
}
