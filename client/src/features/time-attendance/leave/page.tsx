import { useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { LeaveHeader } from "./components/LeaveHeader";
import { LeaveHubView } from "./components/LeaveHubView";
import { CreateLeaveForm } from "./components/form/CreateLeaveForm";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { LeaveSettingsView } from "./components/settings/LeaveSettingsView";
import { LeaveTypeForm } from "./components/settings/LeaveTypeForm";
import { useLeaveSettings } from "./hooks/useLeaveSettings";
import { useLeave } from "./hooks/useLeave";
import { INITIAL_LEAVE_FORM } from "./constants";
import { HolidaysView } from "../holidays/HolidaysView";

export default function Leave() {
  const [searchParams, setSearchParams] = useSearchParams();
  const l = useLeave();
  const settings = useLeaveSettings();
  const [viewMode, setViewMode] = useState<"hub" | "settings" | "create_type">("hub");
  const [formMode, setFormMode] = useState<"self" | "for_employee" | "direct_create">("self");
  const [showHolidaysModal, setShowHolidaysModal] = useState(false);

  const handleOpenApprovalModal = useCallback((req: any, action: "approved" | "rejected") => {
    l.setSelectedRequest(req);
    l.setApprovalAction(action);
    l.setApprovalNote("");
    l.setShowApprovalModal(true);
  }, [l]);

  const handleOpenCancelModal = useCallback((req: any) => {
    l.setCancelTargetRequest(req);
    l.setCancelReason("");
    l.setShowCancelModal(true);
  }, [l]);

  const handleOpenRequestModalForEmp = useCallback((empId: string, leaveType?: string) => {
    const isSelf = empId === l.myEmployee?.id;
    setFormMode(isSelf ? "self" : "for_employee");
    l.setFormData({
      ...INITIAL_LEAVE_FORM,
      employee_id: empId,
      ...(leaveType ? { leave_type: leaveType } : {}),
    });
    l.setShowForm(true);
  }, [l]);

  if (l.loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (l.isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-slate-50/60 p-4 sm:p-6 lg:p-8 space-y-6">
        <LeaveHeader onLeaveTodayCount={0} filteredRequests={[]} onRequestLeave={() => {}} />
        <PartnerBranchPrivacyShield moduleName="Leave Management" userBranchName={l.userBranchName} hasNoBranch={!l.userBranchId} />
      </div>
    );
  }

  if (searchParams.get("view") === "holidays") {
    return (
      <HolidaysView
        onBackToLeave={() => {
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.delete("view");
            return next;
          });
        }}
      />
    );
  }

  if (l.showForm) {
    const isSuperAdmin = Boolean(
      l.isSuperAdmin ||
      l.actorRole?.toLowerCase().includes("super admin") ||
      l.actorRole?.toLowerCase().includes("superadmin")
    );

    return (
      <CreateLeaveForm
        onBack={() => {
          l.setShowForm(false);
          l.setFormData(INITIAL_LEAVE_FORM);
        }}
        employees={l.employees}
        myEmployee={l.myEmployee}
        formData={l.formData}
        setFormData={l.setFormData}
        submitting={l.submitting}
        canManage={l.canManage}
        isSuperAdmin={isSuperAdmin}
        isBranchAdmin={l.isBranchAdmin}
        myApproverName={l.myApproverName}
        hrApprovers={l.hrApprovers}
        getLeaveTypeStats={l.getLeaveTypeStats}
        onSubmit={async (e) => {
          await l.handleSubmitRequest(e, { isDirectCreate: formMode === "direct_create" });
        }}
        formMode={formMode}
        leaveTypes={settings.leaveTypes}
      />
    );
  }

  const canModifyLeaveSettings = Boolean(l.isSuperAdmin || l.isBranchAdmin || l.isAdmin);

  if (viewMode === "create_type") {
    if (!canModifyLeaveSettings) {
      return (
        <div className="min-h-screen bg-slate-50/60 p-6 font-sans">
          <div className="p-6 bg-white border border-gray-200 rounded-2xl max-w-md mx-auto text-center space-y-3">
            <i className="ri-shield-keyhole-line text-3xl text-rose-500" />
            <h3 className="text-base font-bold text-gray-900">Permission Denied</h3>
            <p className="text-xs text-gray-500">Only BU Admin and Super Admin have permission to create or modify leave types.</p>
            <button onClick={() => setViewMode("hub")} className="px-4 py-2 bg-[#253C7D] text-white text-xs font-bold rounded-xl cursor-pointer">
              Back to Leave Hub
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-slate-50/60 p-4 sm:p-6 lg:p-8 space-y-6">
        <LeaveTypeForm
          initialData={settings.editingType}
          onSave={async (data) => {
            const success = await settings.handleSave(data);
            if (success) setViewMode("settings");
            return success;
          }}
          onBack={() => {
            settings.setEditingType(null);
            setViewMode("settings");
          }}
          saving={settings.saving}
        />
      </div>
    );
  }

  if (viewMode === "settings") {
    return (
      <div className="min-h-screen bg-slate-50/60 p-4 sm:p-6 lg:p-8 space-y-6">
        {settings.toast && (
          <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-extrabold flex items-center gap-2 ${settings.toast.type === "success" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
            <span>{settings.toast.message}</span>
          </div>
        )}
        <LeaveSettingsView
          leaveTypes={settings.leaveTypes}
          loading={settings.loading}
          searchQuery={settings.searchQuery}
          setSearchQuery={settings.setSearchQuery}
          canModify={canModifyLeaveSettings}
          employees={l.employees}
          availableLeaveCodes={settings.leaveTypes.map((t) => t.code)}
          onCreateNew={() => {
            settings.setEditingType(null);
            setViewMode("create_type");
          }}
          onEdit={(type) => {
            settings.setEditingType(type);
            setViewMode("create_type");
          }}
          onDelete={settings.handleDelete}
          onToggleActive={settings.handleToggleActive}
          onBack={() => setViewMode("hub")}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/60 p-4 sm:p-6 lg:p-8 space-y-6">
      {l.toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-extrabold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-150 ${l.toast.type === "success" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : l.toast.type === "error" ? "bg-rose-50 text-rose-800 border-rose-200" : "bg-slate-50 text-slate-800 border-slate-200"}`}>
          <i className={`text-sm ${l.toast.type === "success" ? "ri-checkbox-circle-fill text-emerald-600" : l.toast.type === "error" ? "ri-error-warning-fill text-rose-600" : "ri-information-fill text-slate-600"}`} />
          <span>{l.toast.message}</span>
        </div>
      )}

      <LeaveHubView
        l={l}
        canModifyLeaveSettings={canModifyLeaveSettings}
        onOpenLeaveSettings={() => setViewMode("settings")}
        onRequestLeaveSelf={() => {
          setFormMode("self");
          l.setFormData({ ...INITIAL_LEAVE_FORM, employee_id: l.myEmployee?.id || "" });
          l.setShowForm(true);
        }}
        onRequestLeaveFor={() => {
          setFormMode("for_employee");
          l.setFormData({ ...INITIAL_LEAVE_FORM, employee_id: "" });
          l.setShowForm(true);
        }}
        onDirectCreate={() => {
          setFormMode("direct_create");
          l.setFormData({ ...INITIAL_LEAVE_FORM, employee_id: "" });
          l.setShowForm(true);
        }}
        onRequestLeaveForEmp={handleOpenRequestModalForEmp}
        onOpenApprovalModal={handleOpenApprovalModal}
        onOpenCancelModal={handleOpenCancelModal}
        showHolidaysModal={showHolidaysModal}
        setShowHolidaysModal={setShowHolidaysModal}
      />
    </div>
  );
}
