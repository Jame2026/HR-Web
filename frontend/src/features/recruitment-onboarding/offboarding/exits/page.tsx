import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import { useExitData } from "./hooks/useExitData";
import { useExitMutations } from "./hooks/useExitMutations";
import { useExitPermission } from "./hooks/useExitPermission";
import { useExitFormOptions } from "./hooks/useExitFormOptions";
import { ExitHeader } from "./components/ExitHeader";
import { ExitFilterBar } from "./components/ExitFilterBar";
import { ExitTable } from "./components/ExitTable";
import { ExitFormModal } from "./components/ExitFormModal";
import { ExitInterviewModal } from "./components/ExitInterviewModal";
import { exportExitXLSX } from "./exports/exportExitXLSX";
import { exportExitPDF } from "./exports/exportExitPDF";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { EMPTY_EXIT_FORM, exitToFormState, type EmployeeExit, type ExitFormState } from "./types";

export default function ExitPage() {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { role, isAdmin, isSuperAdmin, canEdit, can } = usePermissions();
  const { canManageExitSettings } = useExitPermission();
  const { exitTypes } = useExitFormOptions();
  const { isPartnerBranchBlocked, targetBranch, userBranchId, userBranchName, branches } = useBranchScope();

  const currentBranchId = targetBranch || userBranchId || null;
  const currentBranchName =
    branches.find((b) => b.id === currentBranchId)?.name || userBranchName || null;

  const actorName = (user?.user_metadata?.full_name as string) || (user?.user_metadata?.display_name as string) || user?.email || "";
  const actorRole = role?.name || (user?.user_metadata?.role as string) || "";

  const [showSalary, setShowSalary] = useState(false);
  const [filterReasonType, setFilterReasonType] = useState("all");

  const {
    filtered, loading, statusTypes, searchQuery, setSearchQuery,
    filterExitType, setFilterExitType,
    filterBranch, setFilterBranch,
    filterWorkLocation, setFilterWorkLocation,
    filterDivision, setFilterDivision,
    filterDept, setFilterDept,
    filterRole, setFilterRole,
    filterEmployeeType, setFilterEmployeeType,
    filterEmployeeLevel, setFilterEmployeeLevel,
    branches: filterBranches, workLocations, departments, divisions, positions, employeeTypes, employeeLevels,
    loadData,
  } = useExitData();

  const {
    saving, createExit, updateExit, deleteExit, uploadDocument,
  } = useExitMutations({ loadData, actorName, actorRole });

  const [showModal, setShowModal] = useState(false);
  const [editingExit, setEditingExit] = useState<EmployeeExit | null>(null);
  const [interviewExit, setInterviewExit] = useState<EmployeeExit | null>(null);
  const [form, setForm] = useState<ExitFormState>(EMPTY_EXIT_FORM);

  const canManage = canEdit || isAdmin || isSuperAdmin;
  const canViewEmployees = can("employees");
  const canViewChangeStatus = can("change-statuses") || can("movements") || can("employees");
  const canViewWarnings = can("warnings");
  const canViewComplaints = can("complaints");

  const handleOpenRecord = useCallback(() => {
    if (!canManage) return;
    setEditingExit(null);
    setForm(EMPTY_EXIT_FORM);
    setShowModal(true);
  }, [canManage]);

  const handleEdit = useCallback((exit: EmployeeExit) => {
    setEditingExit(exit);
    setForm(exitToFormState(exit));
    setShowModal(true);
  }, []);

  const handleDelete = useCallback(
    async (id: string) => {
      if (await confirmAction(appUiText("Are you sure you want to delete this exit record?"))) {
        await deleteExit(id);
      }
    },
    [deleteExit]
  );

  const handleRecover = useCallback(async (exit: EmployeeExit) => {
    if (!exit.employee_id) return;
    try {
      const requestedStatus = String(exit.reason_type || "active").toLowerCase();
      const status = requestedStatus === "active" ? "active" : requestedStatus;
      await api.put(`/employees/${encodeURIComponent(exit.employee_id)}`, { status });
      toast(appUiText("Employee Status Updated"), appUiText("Employee status is now {{value0}}.", { value0: (status) }), "success");
      await loadData();
    } catch (error) {
      toast(appUiText("Restore Failed"), error instanceof Error ? error.message : appUiText("Could not restore employee status."), "error");
    }
  }, [loadData]);

  const handleMoveBack = useCallback(async (exit: EmployeeExit) => {
    if (!exit.employee_id) return;
    const name = formatKhmerFullName(exit.employees);
    const confirmed = await confirmAction({
      message: appUiText("Move {{value0}} back to Employee? Their status becomes Active and the exit is removed from this list.", { value0: name }),
      confirmLabel: appUiText("Move back"),
      tone: "standard",
    });
    if (!confirmed) return;
    try {
      await api.post(`/employees/${encodeURIComponent(exit.employee_id)}/status`, { status: "active" });
      toast(appUiText("Employee Status Updated"), appUiText("{{value0}} is back in Employee.", { value0: name }), "success");
      await loadData();
    } catch (error) {
      toast(appUiText("Restore Failed"), error instanceof Error ? error.message : appUiText("Could not restore employee status."), "error");
    }
  }, [loadData]);

  const handleSubmit = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      const success = editingExit ? await updateExit(editingExit.id, form) : await createExit(form);
      if (success) {
        setShowModal(false);
        setEditingExit(null);
        setForm(EMPTY_EXIT_FORM);
      }
    },
    [editingExit, form, updateExit, createExit]
  );

  const handleExportXLSX = useCallback(() => exportExitXLSX(filtered), [filtered]);
  const handleExportPDF = useCallback(() => exportExitPDF(filtered), [filtered]);

  const displayedExits = filterReasonType === "all"
    ? filtered
    : filtered.filter((ex) => ex.reason_type === filterReasonType);

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-white p-3 sm:p-4 lg:p-5 font-sans">
        <PartnerBranchPrivacyShield moduleName="Exit Management" userBranchName={targetBranch || ""} hasNoBranch={false} />
      </div>
    );
  }

  if (showModal) {
    return (
      <ExitFormModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingExit(null);
          setForm(EMPTY_EXIT_FORM);
        }}
        editing={editingExit}
        form={form}
        setForm={setForm}
        saving={saving}
        onSubmit={handleSubmit}
        onUploadDocument={uploadDocument}
        branchId={currentBranchId}
        branchName={currentBranchName}
      />
    );
  }

  return (
    <RequestSettingsProvider module="exit">
    <div className="min-h-screen bg-white p-3 sm:p-4 lg:p-5 font-sans">
      <ExitHeader
        onRecord={handleOpenRecord}
        exits={displayedExits}
        canViewEmployees={canViewEmployees}
        canViewChangeStatus={canViewChangeStatus}
        canViewWarnings={canViewWarnings}
        canViewComplaints={canViewComplaints}
        canManage={canManage}
        canManageSettings={canManageExitSettings}
        canCreateExit={canManage}
        onOpenSettings={() => navigate("/exit/settings")}
      />

      <section aria-label={$ui("Exit records")} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <ExitFilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          filterExitType={filterExitType}
          setFilterExitType={setFilterExitType}
          filterReasonType={filterReasonType}
          setFilterReasonType={setFilterReasonType}
          filterBranch={filterBranch}
          setFilterBranch={setFilterBranch}
          filterWorkLocation={filterWorkLocation}
          setFilterWorkLocation={setFilterWorkLocation}
          filterDivision={filterDivision}
          setFilterDivision={setFilterDivision}
          filterDept={filterDept}
          setFilterDept={setFilterDept}
          filterRole={filterRole}
          setFilterRole={setFilterRole}
          filterEmployeeType={filterEmployeeType}
          setFilterEmployeeType={setFilterEmployeeType}
          filterEmployeeLevel={filterEmployeeLevel}
          setFilterEmployeeLevel={setFilterEmployeeLevel}
          branches={filterBranches}
          workSites={workLocations}
          divisions={divisions}
          depts={departments}
          positions={positions}
          employeeTypes={employeeTypes}
          employeeLevels={employeeLevels}
          showSalary={showSalary}
          onToggleSalary={() => setShowSalary(!showSalary)}
          onExportXLSX={handleExportXLSX}
          onExportPDF={handleExportPDF}
          exitTypeOptions={exitTypes}
        />

        <div className="overflow-hidden bg-card">
          <ExitTable
            exits={displayedExits}
            loading={loading}
            showSalary={showSalary}
            canManage={canManage}
            canCreateExit={canManage}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onRecord={handleOpenRecord}
            onInterview={(ex) => setInterviewExit(ex)}
            onRecover={handleRecover}
            onMoveBack={handleMoveBack}
            statusTypes={statusTypes}
          />
        </div>
      </section>

      {interviewExit && (
        <ExitInterviewModal
          isOpen={Boolean(interviewExit)}
          onClose={() => setInterviewExit(null)}
          exitItem={interviewExit}
        />
      )}
    </div>
    </RequestSettingsProvider>
  );
}

