import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { approvalApi, approvalRequestPath } from "./api";

/**
 * Opens the original request (e.g. the Time Request detail) for an approval id.
 * Used by approval-flow notifications, which only carry the approval id.
 * Falls back to the approval review page if the approval can't be loaded.
 */
export default function ApprovalRequestRedirect() {
  const $ui = useUiText();
  const { id = "" } = useParams();
  const [target, setTarget] = useState<string>();

  useEffect(() => {
    let active = true;
    const fallback = `/approval-review/${encodeURIComponent(id)}`;
    void approvalApi.getReview(id)
      .then(review => { if (active) setTarget(approvalRequestPath(review.module, review.requestId) || fallback); })
      .catch(() => { if (active) setTarget(fallback); });
    return () => { active = false; };
  }, [id]);

  if (target) return <Navigate to={target} replace />;
  return <p role="status" className="p-6 text-sm text-muted-foreground">{$ui("Loading...")}</p>;
}
