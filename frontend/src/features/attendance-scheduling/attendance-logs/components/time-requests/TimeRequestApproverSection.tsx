import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useEffect, useState } from "react";
import { fetchTimeRequestApprovalPreview, type TimeRequestApprovalPreview } from "../../services/timeRequestService";
import type { Employee } from "../../types";

interface Props { employeeId: string; loadingApprovers: boolean; assignedApprover: Employee | null }

/**
 * Show the selected supervisor or HR fallback and its loading state.
 */
export function TimeRequestApproverSection({ employeeId, loadingApprovers, assignedApprover }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [result, setResult] = useState<{ employeeId: string; preview: TimeRequestApprovalPreview | null; error?: string } | null>(null);
  useEffect(() => {
    if (!employeeId) return;
    let active = true;
    fetchTimeRequestApprovalPreview(employeeId)
      .then(preview => { if (active) setResult({ employeeId, preview }); })
      .catch((cause: unknown) => {
        if (active) setResult({ employeeId, preview: null, error: cause instanceof Error ? cause.message : "Could not load the approval flow." });
      });
    return () => { active = false; };
  }, [employeeId]);

  const current = result?.employeeId === employeeId ? result : null;
  if (employeeId && (!current || current.preview || current.error)) {
    return (
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[#0077b6] dark:text-sky-400">{$ui("Approvers Info")}</h2>
        {!current && <p role="status" className="text-xs text-muted-foreground">{$ui("Loading approvers...")}</p>}
        {current?.error && <p role="alert" className="text-xs text-destructive">{current.error}</p>}
        {current?.preview?.steps ? (
          <div className="divide-y divide-border overflow-hidden rounded-md border border-border text-xs">
            {current.preview.steps.map(step => (
              <div key={step.id} className="space-y-1 px-4 py-3">
                <p className="font-semibold">{$ui("Step")} {step.step} · {step.title}{step.condition && ` · ${step.condition}`}</p>
                {current.preview?.reviewers.filter(reviewer => step.reviewer_ids.includes(reviewer.id)).map(reviewer => (
                  <p key={reviewer.id}>{reviewer.display_name || `${reviewer.first_name} ${reviewer.last_name}`}</p>
                ))}
              </div>
            ))}
          </div>
        ) : current?.preview && (
          <div className="overflow-hidden rounded-md border border-border text-xs">
            <div className="bg-muted px-4 py-2 font-semibold">
              {$ui({ supervisor: "Line Supervisor", and: "AND — All reviewers must approve", or: "OR — Any reviewer can approve" }[current.preview.mode])}
            </div>
            <ul className="divide-y divide-border">
              {current.preview.reviewers.map(reviewer => (
                <li key={reviewer.id} className="px-4 py-3">{reviewer.display_name || `${reviewer.first_name} ${reviewer.last_name}`}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  return (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">{$ui("APPROVERS INFO")}</h2>

            {loadingApprovers && (
              <div className="py-6 text-center text-xs text-muted-foreground">
                <div className="w-4 h-4 border-2 border-[#5b9bd5] border-t-transparent rounded-full animate-spin mx-auto mb-1" />
                <span>{$ui("Loading approver...")}</span>
              </div>
            )}
            {!loadingApprovers && assignedApprover && (
              <div>
                {/* Step 1 Banner (Corarl HR Screenshot 2) */}
                <div className="bg-[#5b9bd5] text-white font-semibold text-xs py-1.5 px-4 rounded-t-lg text-center">{$ui("Step 1")}</div>

                {/* Approvers Card Body */}
                <div className="border border-t-0 border-border rounded-b-lg p-4 sm:p-5 bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-muted border border-border flex items-center justify-center shrink-0">
                      {assignedApprover.avatar_url ? (
                        <img
                          src={assignedApprover.avatar_url}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-bold text-primary">{assignedApprover.first_name?.[0] || "A"}</span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        {assignedApprover.first_name} {assignedApprover.last_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {assignedApprover.role || assignedApprover.position || $ui("Approver")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {!loadingApprovers && !assignedApprover && (
              <div className="py-6 text-center text-xs text-muted-foreground font-medium">{$ui("No Approver")}</div>
            )}
          </div>

  );
}
