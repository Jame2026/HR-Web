import { Link } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";

/** Link that opens the approval review full page for an approval instance. */
export function ApprovalReviewLink({ id }: Readonly<{ id: string }>) {
  const $ui = useUiText();
  const reviewPath = `/approval-review/${encodeURIComponent(id)}`;

  return (
    <Link
      to={reviewPath}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-primary hover:bg-muted"
    >
      <i aria-hidden="true" className="ri-git-branch-line" />
      {$ui("View Approval Flow")}
    </Link>
  );
}
