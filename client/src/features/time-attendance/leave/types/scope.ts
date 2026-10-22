export type LeaveRequestScope = "my_requests" | "to_review" | "team_requests";

export interface LeaveScopeCount {
  myCount: number;
  toReviewCount: number;
  teamCount: number;
}
