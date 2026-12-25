import { useUiText } from "@/hooks/useUiText";
import { ApprovalPreviewViews } from "@/features/system-admin-audit/approval-flows/ApprovalPreview";
import type { ApprovalProgress } from "@/features/system-admin-audit/approval-flows/types";
import type { Employee } from "../../types";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

/** Approvers Info for a time request without a global flow: the single approver, or a loading / empty notice. */
export function TimeRequestApproverSection({ loading, approver }: { loading: boolean; approver: Employee | null }) {
  const $ui = useUiText();
  const name = approver ? getAttendanceEmployeeName(approver) : "";
  if (!loading && approver) {
    const review: ApprovalProgress = {
      name: "",
      status: "pending",
      currentStep: 1,
      openSteps: [1],
      stages: [{ number: 1, mode: "AND", reviewers: [name], groups: [[name]] }],
      decisions: [],
      reviewerProfiles: [{
        step: 1,
        name,
        avatar_url: approver.avatar_url,
        position: approver.position || approver.role,
        division: approver.division,
        department: approver.department,
      }],
    };
    return <ApprovalPreviewViews review={review} />;
  }

  return (
    <section aria-label={$ui("Approvers Info")} className="space-y-4">
      <h2 className="text-sm font-bold uppercase tracking-wider text-[#0077b6] dark:text-sky-400">
        {$ui("Approvers Info")}
      </h2>
      {loading ? (
        <p role="status" className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
          <span aria-hidden="true" className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
          {$ui("Loading approver...")}
        </p>
      ) : (
        <p className="py-2 text-xs text-muted-foreground">{$ui("No Approver")}</p>
      )}
    </section>
  );
}
