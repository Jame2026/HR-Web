import { useEffect, useState } from "react";
import { prefetchPreview } from "@/features/system-admin-audit/approval-flows/approvalPreviewCache";
import { useBranchScope } from "@/context/BranchContext";
import { CreateLeaveForm, createInitialLeaveForm } from "@/features/leave-holidays";
import { useSelfServiceLeave } from "../hooks/useSelfServiceLeave";
import { LeaveStatsCards } from "./leave/LeaveStatsCards";
import { LeaveRequestsList } from "./leave/LeaveRequestsList";
import type { Employee } from "@/features/leave-holidays";

interface Props {
  employeeId: string;
  employee?: Employee | null;
}

function leaveToastContainerClass(type: string): string {
  if (type === "success") return "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (type === "error") return "bg-rose-50 text-rose-800 border-rose-200";
  return "bg-muted text-foreground border-border";
}

function leaveToastIconClass(type: string): string {
  if (type === "success") return "ri-checkbox-circle-fill text-emerald-600";
  if (type === "error") return "ri-error-warning-fill text-rose-600";
  return "ri-information-fill text-foreground";
}

export default function LeaveTab({ employeeId, employee }: Readonly<Props>) {
  const [showForm, setShowForm] = useState(false);
  const { isSuperAdmin, isBranchAdmin } = useBranchScope();

  useEffect(() => {
    if (employeeId) prefetchPreview("leave", employeeId);
  }, [employeeId]);

  const {
    requests,
    loading,
    submitting,
    toast,
    formData,
    setFormData,
    currentEmployee,
    allEmployees,
    myApproverName,
    hrApprovers,
    getLeaveTypeStats,
    getLeaveBalance,
    handleSubmit,
    handleCancelRequest,
    cancellingId,
    stats,
  } = useSelfServiceLeave({
    employeeId,
    initialEmployee: employee,
    isSuperAdmin,
    isBranchAdmin,
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // When form is active, render the same comprehensive CreateLeaveForm from the Leave page
  if (showForm) {
    return (
      <div className="space-y-6">
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-extrabold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-150 ${leaveToastContainerClass(toast.type)}`}
          >
            <i
              className={`text-sm ${leaveToastIconClass(toast.type)}`}
            />
            <span>{toast.message}</span>
          </div>
        )}

        <CreateLeaveForm
          onBack={() => {
            setShowForm(false);
            setFormData({ ...createInitialLeaveForm(), employee_id: employeeId });
          }}
          employees={allEmployees}
          myEmployee={currentEmployee}
          formData={formData}
          setFormData={setFormData}
          submitting={submitting}
          canManage={false}
          isSuperAdmin={isSuperAdmin}
          isBranchAdmin={isBranchAdmin}
          myApproverName={myApproverName}
          hrApprovers={hrApprovers}
          getLeaveTypeStats={getLeaveTypeStats}
          getLeaveBalance={getLeaveBalance}
          onSubmit={(e) => handleSubmit(e, () => setShowForm(false))}
          formMode="self"
          isEmbedded={true}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-extrabold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-150 ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : toast.type === "error"
              ? "bg-rose-50 text-rose-800 border-rose-200"
              : "bg-muted text-foreground border-border"
          }`}
        >
          <i
            className={`text-sm ${
              toast.type === "success"
                ? "ri-checkbox-circle-fill text-emerald-600"
                : toast.type === "error"
                ? "ri-error-warning-fill text-rose-600"
                : "ri-information-fill text-foreground"
            }`}
          />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Stats row & New Request action */}
      <LeaveStatsCards
        remainingDays={stats.remainingDays}
        totalRequests={stats.totalRequests}
        totalApproved={stats.totalApproved}
        totalPending={stats.totalPending}
        onNewRequest={() => {
          setFormData({ ...createInitialLeaveForm(), employee_id: employeeId });
          setShowForm(true);
        }}
      />

      {/* Leave Requests History List */}
      <LeaveRequestsList
        requests={requests}
        onCancelRequest={handleCancelRequest}
        cancellingId={cancellingId}
      />
    </div>
  );
}
