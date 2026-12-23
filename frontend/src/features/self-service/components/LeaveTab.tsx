import { useEffect, useState } from "react";
import { prefetchPreview } from "@/features/system-admin-audit/approval-flows/approvalPreviewCache";
import { useBranchScope } from "@/context/BranchContext";
import { CreateLeaveForm, createInitialLeaveForm } from "@/features/leave-holidays";
import { useSelfServiceLeave } from "../hooks/useSelfServiceLeave";
import { LeaveStatsCards } from "./leave/LeaveStatsCards";
import { LeaveRequestsList } from "./leave/LeaveRequestsList";
import type { Employee } from "@/features/leave-holidays";
import { FloatingAlert } from "@/components/alerts";

interface Props {
  employeeId: string;
  employee?: Employee | null;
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
        {toast && <FloatingAlert variant={toast.type} message={toast.message} />}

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
      {toast && <FloatingAlert variant={toast.type} message={toast.message} />}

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
