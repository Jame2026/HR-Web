import type { Employee } from "../../types";

interface Props { loadingApprovers: boolean; assignedApprover: Employee | null }

export function TimeRequestApproverSection({ loadingApprovers, assignedApprover }: Readonly<Props>) {
  return (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">
              APPROVERS INFO
            </h2>

            {loadingApprovers && (
              <div className="py-6 text-center text-xs text-gray-400">
                <div className="w-4 h-4 border-2 border-[#5b9bd5] border-t-transparent rounded-full animate-spin mx-auto mb-1" />
                <span>Loading approver...</span>
              </div>
            )}
            {!loadingApprovers && assignedApprover && (
              <div>
                {/* Step 1 Banner (Corarl HR Screenshot 2) */}
                <div className="bg-[#5b9bd5] text-white font-semibold text-xs py-1.5 px-4 rounded-t-lg text-center">
                  Step 1
                </div>

                {/* Approvers Card Body */}
                <div className="border border-t-0 border-gray-200 dark:border-slate-800 rounded-b-lg p-4 sm:p-5 bg-white dark:bg-slate-900">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 border border-gray-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                      {assignedApprover.avatar_url ? (
                        <img
                          src={assignedApprover.avatar_url}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-bold text-[#253C7D]">{assignedApprover.first_name?.[0] || "A"}</span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-900 dark:text-slate-100">
                        {assignedApprover.first_name} {assignedApprover.last_name}
                      </p>
                      <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-0.5">
                        {assignedApprover.role || assignedApprover.position || "Approver"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {!loadingApprovers && !assignedApprover && (
              <div className="py-6 text-center text-xs text-gray-400 dark:text-slate-500 font-medium">
                No Approver
              </div>
            )}
          </div>

  );
}
