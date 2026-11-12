import { startOnboarding } from "./onboarding";

/**
 * Hires a candidate and starts onboarding in one server transaction: creates or updates the employee
 * (photo, CV and details from the candidate), marks the candidate and application hired, and opens the request.
 */
export function startOnboardingForCandidate(
  candidateId: string,
  requestedBy: string,
  branchId?: string,
  joinDate?: string
) {
  return startOnboarding({ candidateId, requestedBy, branchId, joinDate });
}
