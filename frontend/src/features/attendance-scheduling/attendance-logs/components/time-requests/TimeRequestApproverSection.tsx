import { useUiText } from "@/hooks/useUiText";
import type { Employee } from "../../types";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

export function TimeRequestApproverSection({ loading, approver }: { loading: boolean; approver: Employee | null }) {
  const $ui = useUiText();
  const name = approver ? getAttendanceEmployeeName(approver) : "";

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
      ) : approver ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <p className="bg-[#5b9bd5] px-4 py-1.5 text-center text-xs font-semibold text-white">{$ui("Step 1")}</p>
          <div className="flex items-center gap-3 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-xs font-semibold text-primary">
              {approver.avatar_url ? <img src={approver.avatar_url} alt="" className="size-full object-cover" /> : name.charAt(0)}
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">{name}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{approver.position || approver.role || $ui("Approver")}</p>
            </div>
          </div>
        </div>
      ) : (
        <p className="py-2 text-xs text-muted-foreground">{$ui("No Approver")}</p>
      )}
    </section>
  );
}
