import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Employee } from "../../types";

interface Props { loadingApprovers: boolean; assignedApprover: Employee | null }

/**
 * Show the selected supervisor or HR fallback and its loading state.
 */
export function TimeRequestApproverSection({ loadingApprovers, assignedApprover }: Readonly<Props>) {
  const $ui = useAppUiText();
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
