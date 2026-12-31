import type { ApprovalModule } from "./types";

/** Page that shows the original request (with its detail open) for an approval's module and request id. */
export function approvalRequestPath(module: ApprovalModule, requestId: string) {
  const id = encodeURIComponent(requestId);
  return {
    overtime: `/overtime?highlight=${id}`,
    leave: `/leave?highlight=${id}`,
    time_request: `/attendance?view=time-requests&highlight=${id}`,
    mission: `/missions/view/${id}`,
    asset_purchase: `/assets?tab=requests&detail=request:${id}`,
    asset_repair: `/assets?tab=requests&detail=request:${id}`,
    hiring_request: `/hire?tab=requisitions&highlight=${id}`,
    offer_letter: `/hire?tab=offers&highlight=${id}`,
  }[module];
}
