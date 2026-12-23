import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useCallback, useEffect } from "react";
import { prefetchPreview } from "@/features/system-admin-audit/approval-flows/approvalPreviewCache";
import { useSearchParams } from "react-router-dom";
import { LeaveHeader } from "./components/LeaveHeader";
import { LeaveHubView } from "./components/LeaveHubView";
import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import { LeaveLoadingSkeleton } from "./components/LeaveLoadingSkeleton";
import { CreateLeaveForm } from "./components/form/CreateLeaveForm";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { LeaveSettingsView } from "./components/settings/LeaveSettingsView";
import { LeaveTypeForm } from "./components/settings/LeaveTypeForm";
import { useLeaveSettings } from "./hooks/useLeaveSettings";
import { useLeave } from "./hooks/useLeave";
import { createInitialLeaveForm } from "./constants";
import { HolidaysView } from "../holidays/HolidaysView";

const LEAVE_TOAST_STYLES = {
  success: {
    container: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: "ri-checkbox-circle-fill text-emerald-600",
  },
  error: {
    container: "bg-rose-50 text-rose-800 border-rose-200",
    icon: "ri-error-warning-fill text-rose-600",
  },
  info: {
    container: "bg-muted text-foreground border-border",
    icon: "ri-information-fill text-foreground",
  },
} as const;

function resolveIsSuperAdmin(flag: boolean | undefined, role: string | undefined): boolean {
  const normalizedRole = role?.toLowerCase() ?? "";
  return Boolean(
    flag || normalizedRole.includes("super admin") || normalizedRole.includes("superadmin")
  );
}

function LeaveToast({ toast }: Readonly<{ toast: { type: "success" | "error" | "info"; message: string } }>) {
  const tone = LEAVE_TOAST_STYLES[toast.type];
  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
      className={`fixed bottom-24 right-4 z-[80] max-w-md px-4 py-3 rounded-2xl shadow-xl border text-xs font-extrabold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-150 md:bottom-5 md:right-5 ${tone.container}`}
    >
      <i className={`text-sm shrink-0 ${tone.icon}`} />
      <span>{toast.message}</span>
    </div>
  );
}

export default function Leave() {
  const $ui = useAppUiText();
  const [searchParams, setSearchParams] = useSearchParams();
  const l = useLeave();
  const settings = useLeaveSettings();
  const [viewMode, setViewMode] = useState<"hub" | "settings" | "create_type">("hub");
  const [formMode, setFormMode] = useState<"self" | "for_employee" | "direct_create">("self");
  const [showHolidaysModal, setShowHolidaysModal] = useState(false);

  const myEmployeeId = l.myEmployee?.id;
  useEffect(() => {
    if (myEmployeeId) prefetchPreview("leave", myEmployeeId);
  }, [myEmployeeId]);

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


  if (l.loading) {
    return (
      <>
        {l.toast && <LeaveToast toast={l.toast} />}
        <LeaveLoadingSkeleton />
      </>
    );
  }

  if (l.isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-background p-3 sm:p-4 lg:p-5 space-y-6">
        <LeaveHeader requestCount={0} onRequestLeave={() => {}} />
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
    const isSuperAdmin = resolveIsSuperAdmin(l.isSuperAdmin, l.actorRole);

    return (
      <>
        {l.toast && <LeaveToast toast={l.toast} />}
        <CreateLeaveForm
          onBack={() => {
            l.setShowForm(false);
            l.setFormData(createInitialLeaveForm());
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
          getLeaveBalance={l.getLeaveBalance}
          onSubmit={async (e) => {
            await l.handleSubmitRequest(e, { isDirectCreate: formMode === "direct_create" });
          }}
          formMode={formMode}
          leaveTypes={settings.leaveTypes}
        />
      </>
    );
  }

  const canModifyLeaveSettings = Boolean(l.isSuperAdmin || l.isBranchAdmin || l.isAdmin);

  if (viewMode === "create_type") {
    if (!canModifyLeaveSettings) {
      return (
        <div className="min-h-screen bg-background p-3 sm:p-4 lg:p-5 font-sans">
          <div className="p-6 bg-white border border-border rounded-xl max-w-md mx-auto text-center space-y-3 shadow-xs">
            <i className="ri-shield-keyhole-line text-3xl text-rose-500" />
            <h3 className="text-base font-bold text-foreground">{$ui("Permission Denied")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Only BU Admin and Super Admin have permission to create or modify leave types.")}</p>
            <button onClick={() => setViewMode("hub")} className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded cursor-pointer">{$ui("Back to Leave Hub")}</button>
          </div>
        </div>
      );
    }

    return (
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
    );
  }

  if (viewMode === "settings") {
    return (
      <div className="min-h-screen bg-background p-3 sm:p-4 lg:p-5 space-y-6 font-sans">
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

  const hub = (
    <div className="min-h-screen bg-background p-3 sm:p-4 lg:p-5 space-y-6">
      {l.toast && <LeaveToast toast={l.toast} />}

      <LeaveHubView
        l={l}
        canModifyLeaveSettings={canModifyLeaveSettings}
        onOpenLeaveSettings={() => setViewMode("settings")}
        onRequestLeaveSelf={() => {
          setFormMode("self");
          l.setFormData({ ...createInitialLeaveForm(), employee_id: l.myEmployee?.id || "" });
          l.setShowForm(true);
        }}
        onRequestLeaveFor={() => {
          setFormMode("for_employee");
          l.setFormData({ ...createInitialLeaveForm(), employee_id: "" });
          l.setShowForm(true);
        }}
        onDirectCreate={() => {
          setFormMode("direct_create");
          l.setFormData({ ...createInitialLeaveForm(), employee_id: "" });
          l.setShowForm(true);
        }}
        onOpenApprovalModal={handleOpenApprovalModal}
        onOpenCancelModal={handleOpenCancelModal}
        showHolidaysModal={showHolidaysModal}
        setShowHolidaysModal={setShowHolidaysModal}
      />
    </div>
  );
  return <RequestSettingsProvider module="leave">{hub}</RequestSettingsProvider>;
}
