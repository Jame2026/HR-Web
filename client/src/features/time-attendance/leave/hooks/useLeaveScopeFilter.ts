import { useState, useMemo } from "react";
import type { LeaveRequest } from "../types";
import type { LeaveRequestScope, LeaveScopeCount } from "../types/scope";
import { canUserActOnRequest } from "../utils/leaveApprovalChain";
import { isEmployeeHrReviewer } from "../services/leaveHrReviewerService";

export interface UseLeaveScopeFilterOptions {
  requests: LeaveRequest[];
  myEmployeeId: string;
  myDepartment?: string;
  actorRole?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  hasRoleApprovalAccess?: boolean;
  hasManagerEndorseAccess?: boolean;
  hasBuAdminEndorseAccess?: boolean;
  canViewAll?: boolean;
  canViewOwnBranch?: boolean;
  canApproveLeave?: boolean;
  hasSubordinates?: boolean;
  isHrReviewer?: boolean;
}

export function useLeaveScopeFilter({
  requests,
  myEmployeeId,
  myDepartment,
  actorRole,
  isSuperAdmin,
  isBranchAdmin,
  hasRoleApprovalAccess,
  hasManagerEndorseAccess,
  hasBuAdminEndorseAccess,
  canViewAll,
  canViewOwnBranch,
  canApproveLeave,
  hasSubordinates,
  isHrReviewer,
}: UseLeaveScopeFilterOptions) {
  const isDesignatedReviewer = Boolean(
    isHrReviewer ||
    (myEmployeeId && isEmployeeHrReviewer(myEmployeeId))
  );

  const canViewOtherRequests = Boolean(
    isSuperAdmin ||
    isBranchAdmin ||
    canViewAll ||
    canViewOwnBranch ||
    isDesignatedReviewer ||
    hasSubordinates
  );

  const canReviewAnyRequest = Boolean(
    isSuperAdmin ||
    isBranchAdmin ||
    canApproveLeave ||
    isDesignatedReviewer ||
    hasRoleApprovalAccess ||
    hasManagerEndorseAccess ||
    hasBuAdminEndorseAccess
  );

  const { myCount, toReviewCount, teamCount, toReviewMap } = useMemo(() => {
    let my = 0;
    let toReview = 0;
    let team = 0;
    const map = new Map<string, boolean>();

    for (const r of requests) {
      const isOwn = myEmployeeId ? r.employee_id === myEmployeeId : false;
      if (isOwn) {
        my++;
      } else {
        team++;
      }

      if (canReviewAnyRequest && r.status === "pending") {
        const { canAct } = canUserActOnRequest({
          request: r,
          myEmployeeId,
          myDepartment,
          actorRole,
          isSuperAdmin,
          isBranchAdmin,
          hasRoleApprovalAccess,
          hasManagerEndorseAccess,
          hasBuAdminEndorseAccess,
          isHrReviewer: isDesignatedReviewer,
        });
        map.set(r.id, canAct);
        if (canAct) toReview++;
      } else {
        map.set(r.id, false);
      }
    }

    return { myCount: my, toReviewCount: toReview, teamCount: team, toReviewMap: map };
  }, [
    requests,
    myEmployeeId,
    myDepartment,
    actorRole,
    isSuperAdmin,
    isBranchAdmin,
    hasRoleApprovalAccess,
    hasManagerEndorseAccess,
    hasBuAdminEndorseAccess,
    isDesignatedReviewer,
    canReviewAnyRequest,
  ]);

  const [activeScope, setActiveScope] = useState<LeaveRequestScope>(() => {
    if (toReviewCount > 0 && canReviewAnyRequest) return "to_review";
    if (canViewOtherRequests) return "team_requests";
    return "my_requests";
  });

  const scopeFilteredRequests = useMemo(() => {
    if (!canViewOtherRequests && !canReviewAnyRequest) {
      return requests.filter((r) => r.employee_id === myEmployeeId);
    }

    if (activeScope === "my_requests") {
      return requests.filter((r) => r.employee_id === myEmployeeId);
    }

    if (activeScope === "to_review") {
      return requests.filter((r) => toReviewMap.get(r.id) === true);
    }

    // "team_requests": other employees' requests
    return requests.filter((r) => r.employee_id !== myEmployeeId);
  }, [requests, activeScope, myEmployeeId, toReviewMap, canViewOtherRequests, canReviewAnyRequest]);

  const counts: LeaveScopeCount = {
    myCount,
    toReviewCount,
    teamCount,
  };

  return {
    activeScope,
    setActiveScope,
    scopeFilteredRequests,
    counts,
    canViewOtherRequests,
    canReviewAnyRequest,
  };
}
