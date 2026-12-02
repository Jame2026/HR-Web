import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useState, useCallback } from "react";
import type { LeaveRequest, Employee } from "../../types";
import { fetchEmployeeById } from "@/features/employees-hr";
import { api } from "@/shared/lib/apiClient";
import { formatDateTime } from "../../utils/leaveDisplayUtils";
import {
  type ApproverStepConfig,
  getStoredApproverFlow,
  mapEmployeeToApprover,
} from "../../services/leaveApprovalFlowService";

interface LeaveDetailApproversInfoProps {
  request: LeaveRequest;
  onOpenFlowSettings?: () => void;
}

export const LeaveDetailApproversInfo = memo(function LeaveDetailApproversInfo({
  request: r,
}: LeaveDetailApproversInfoProps) {
  const $ui = useAppUiText();
  const [steps, setSteps] = useState<ApproverStepConfig[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFlow = useCallback(async () => {
    try {
      setLoading(true);
      let branchId = r.employees?.branch_id;
      let branchName: string | undefined;
      let reportsTo = (r.employees as any)?.reports_to;

      // Query employee record with branches to accurately match the BU
      const emp = await fetchEmployeeById(r.employee_id);

      if (emp) {
        branchId = emp.branch_id || (emp as any)?.branches?.id || branchId;
        branchName = (emp as any)?.branches?.company_name || (emp as any)?.branches?.name;
        reportsTo = emp.reports_to ?? reportsTo;
      }

      const isSuperAdminPerson = (p: { role?: string | null; name?: string | null; first_name?: string | null; last_name?: string | null }) => {
        const roleStr = (p.role || "").toLowerCase();
        const nameStr = `${p.name || ""}${p.last_name || ""} ${p.first_name || ""}`.toLowerCase();
        return roleStr.includes("super admin") || roleStr.includes("superadmin") || nameStr.includes("superadmin");
      };

      const cleanSteps = (stepsToClean: ApproverStepConfig[]) =>
        stepsToClean
          .map((s) => ({
            ...s,
            approvers: (s.approvers || []).filter((a) => !isSuperAdminPerson(a)),
          }))
          .filter((s) => s.approvers.length > 0);

      // 1. Check if custom flow is configured for this specific BU or primary BU
      const stored = cleanSteps(getStoredApproverFlow(branchId, branchName));

      if (stored.length > 0) {
        setSteps(stored);
        setLoading(false);
        return;
      }

      // 2. If no custom organization flow exists, dynamically build a single BU step
      const dynamicApprovers: Employee[] = [];

      if (reportsTo) {
        const mgr = await fetchEmployeeById(reportsTo);

        if (mgr && !isSuperAdminPerson(mgr)) {
          dynamicApprovers.push(mgr as Employee);
        }
      }

      if (dynamicApprovers.length === 0 && branchId) {
        const branchStaff = await api.get<Employee[]>(`/employees/directory?branchId=${encodeURIComponent(branchId)}`).catch(() => [] as Employee[]);
        const buStaff = branchStaff.filter((e) => /manager|head|director|lead/i.test(e.role || "")).slice(0, 2);

        const cleanBuStaff = (buStaff || []).filter((h) => !isSuperAdminPerson(h));
        dynamicApprovers.push(...(cleanBuStaff as Employee[]));
      }

      if (dynamicApprovers.length > 0) {
        setSteps([
          {
            id: "step-1-bu",
            stepNumber: 1,
            stepTitle: "Step 1",
            condition: "OR",
            approvers: dynamicApprovers.map((h) => mapEmployeeToApprover(h)),
          },
        ]);
      } else {
        setSteps([]);
      }
    } catch (err) {
      console.error("Failed to load dynamic approver flow:", err);
      setSteps(getStoredApproverFlow(r.employees?.branch_id));
    } finally {
      setLoading(false);
    }
  }, [r.employee_id, r.employees]);

  useEffect(() => {
    loadFlow();
    window.addEventListener("leave_approver_flow_updated", loadFlow);
    return () => window.removeEventListener("leave_approver_flow_updated", loadFlow);
  }, [loadFlow]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <h2 className="border-b border-slate-200 pb-3 text-xs font-bold uppercase tracking-wide text-[#4a91b8] dark:border-slate-800 dark:text-sky-400">
        {$ui("Approvers Info")}
      </h2>

      <div className="mt-4 space-y-5">
        {loading ? (
          <div className="py-5 text-center text-xs text-slate-400">{$ui("Loading...")}</div>
        ) : steps.length === 0 ? (
          <div className="py-5 text-center text-xs italic text-slate-400">
            {$ui("No approvers assigned to this step yet.")}
          </div>
        ) : (
          steps.map((step) => (
            <div key={step.id} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="bg-[#5b9bd5] px-4 py-2 text-center text-xs font-medium text-white">
                {step.stepTitle}
              </div>

              <div className="bg-white dark:bg-slate-900">
                {step.approvers.map((item, index) => {
                  const isApproved =
                    r.status === "approved" &&
                    (index === 1 || r.approved_by === item.id || step.approvers.length === 1);
                  const isCancelled = r.status === "cancelled";
                  const isRejected = r.status === "rejected";

                  return (
                    <div key={item.id}>
                      {index > 0 && (
                        <div className="border-b border-slate-100 py-1 pl-10 text-[10px] font-medium uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          {step.condition}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3 border-l-2 border-[#5b9bd5] border-b border-b-slate-100 px-3 py-2.5 dark:border-b-slate-800">
                        <div className="flex min-w-0 items-center gap-3">
                          {item.avatar_url ? (
                            <img
                              src={item.avatar_url}
                              alt={item.name}
                              className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {item.name[0]}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-slate-700 dark:text-slate-100">{item.name}</div>
                            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{item.role}</div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isCancelled ? (
                            <span className="inline-block rounded-sm bg-slate-500 px-2.5 py-0.5 text-[10px] font-medium text-white">{$ui("Cancelled")}</span>
                          ) : isRejected ? (
                            <span className="inline-block rounded-sm bg-rose-500 px-2.5 py-0.5 text-[10px] font-medium text-white">{$ui("Rejected")}</span>
                          ) : isApproved ? (
                            <span className="inline-block rounded-sm bg-[#36c9c6] px-2.5 py-0.5 text-[10px] font-medium text-white">{$ui("Approved")}</span>
                          ) : (
                            <span className="inline-block rounded-sm bg-[#5b9bd5] px-2.5 py-0.5 text-[10px] font-medium text-white">{$ui("Pending")}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
});
