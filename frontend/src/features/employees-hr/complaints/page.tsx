import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useCallback } from "react";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { RequestSettingsProvider } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import { WarningFileViewerModal } from "@/features/employees-hr/warnings/components/WarningFileViewerModal";

import { useComplaintsData } from "./hooks/useComplaintsData";
import { useComplaintMutations } from "./hooks/useComplaintMutations";
import { ComplaintHeader } from "./components/ComplaintHeader";
import { ComplaintFilterBar } from "./components/ComplaintFilterBar";
import { ComplaintTable } from "./components/ComplaintTable";
import { ComplaintDetailModal } from "./components/ComplaintDetailModal";
import { CreateComplaintForm } from "./components/CreateComplaintForm";
import { EMPTY_COMPLAINT_FORM, type ComplaintSuggestion, type ComplaintFormState } from "./types";
import { exportComplaintXLSX } from "./exports/exportComplaintXLSX";
import { exportComplaintsPDF } from "./exports/exportComplaintsPDF";
import { toast } from "@/components/Toast";

export default function ComplaintsPage() {
  const { user } = useAuth();
  const { role } = usePermissions();
  const { isPartnerBranchBlocked, targetBranch, userBranchId, userBranchName, branches } = useBranchScope();

  const currentBranchId = targetBranch || userBranchId || null;
  const currentBranchName = branches.find((b) => b.id === currentBranchId)?.name || userBranchName || null;
  const actorName = (user?.user_metadata?.full_name as string) || (user?.user_metadata?.display_name as string) || user?.email || "";
  const actorRole = role?.name || (user?.user_metadata?.role as string) || "";

  const {
    filtered,
    loading,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    filterDateOption,
    setFilterDateOption,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    filterBranch, setFilterBranch,
    filterWorkLocation, setFilterWorkLocation,
    filterDivision, setFilterDivision,
    filterDept, setFilterDept,
    filterRole, setFilterRole,
    filterEmployeeType, setFilterEmployeeType,
    filterEmployeeLevel, setFilterEmployeeLevel,
    branches: filterBranches, workLocations, departments, divisions, positions, employeeTypes, employeeLevels,
    loadData,
  } = useComplaintsData();

  const { saving, createComplaint, updateComplaint, updateStatus, deleteComplaint, uploadDocument } =
    useComplaintMutations({ loadData, actorName, actorRole });

  const [viewMode, setViewMode] = useState<"table" | "form">("table");
  const [editingRecord, setEditingRecord] = useState<ComplaintSuggestion | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<ComplaintSuggestion | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ url: string; name: string } | null>(null);
  const [form, setForm] = useState<ComplaintFormState>(EMPTY_COMPLAINT_FORM);

  const handleOpenNew = useCallback(() => {
    setEditingRecord(null);
    setForm({ ...EMPTY_COMPLAINT_FORM, target_category: "Business Unit", target_to: currentBranchName || "Business Unit" });
    setViewMode("form");
  }, [currentBranchName]);

  const handleEdit = useCallback((record: ComplaintSuggestion) => {
    setEditingRecord(record);
    setForm({
      employee_id: record.employee_id || "",
      type: record.type,
      entry_date: record.entry_date,
      target_to: record.target_to,
      target_category: record.target_category || "Business Unit",
      show_identity: record.show_identity ?? true,
      subject: record.subject,
      details: record.details,
      suggestion: record.suggestion || "",
      remark: record.remark || "",
      status: record.status,
      attachment_url: record.attachment_url || "",
      attachment_name: record.attachment_name || "",
    });
    setViewMode("form");
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    if (await confirmAction(appUiText("Are you sure you want to delete this record?"))) {
      await deleteComplaint(id);
      if (selectedRecord?.id === id) setSelectedRecord(null);
    }
  }, [deleteComplaint, selectedRecord]);

  const handleSubmit = useCallback(async (e: React.FormEvent, shouldClose: boolean = false) => {
    e.preventDefault();
    if (editingRecord) {
      const success = await updateComplaint(editingRecord.id, form);
      if (success && shouldClose) {
        setViewMode("table");
        setEditingRecord(null);
        setForm(EMPTY_COMPLAINT_FORM);
      }
    } else {
      if (!currentBranchId) {
        toast.warning(appUiText("No Business Unit assigned."));
        return;
      }
      const createdId = await createComplaint(form, currentBranchId);
      if (createdId) {
        if (shouldClose) {
          setViewMode("table");
          setEditingRecord(null);
          setForm(EMPTY_COMPLAINT_FORM);
        } else {
          setEditingRecord({ ...form, id: createdId } as any);
        }
      }
    }
  }, [editingRecord, form, currentBranchId, updateComplaint, createComplaint]);

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-white p-3 sm:p-4 lg:p-5 font-sans">
        <PartnerBranchPrivacyShield moduleName="Complaints & Suggestions" userBranchName={currentBranchName || ""} hasNoBranch={false} />
      </div>
    );
  }

  if (viewMode === "form") {
    return (
      <CreateComplaintForm
        form={form}
        setForm={setForm}
        editingRecord={editingRecord}
        saving={saving}
        branchId={currentBranchId}
        branchName={currentBranchName}
        onBack={() => { setViewMode("table"); setEditingRecord(null); setForm(EMPTY_COMPLAINT_FORM); }}
        onSubmit={handleSubmit}
        onUploadDocument={uploadDocument}
      />
    );
  }

  if (selectedRecord) {
    return (
      <>
        <ComplaintDetailModal
          item={selectedRecord}
          onClose={() => setSelectedRecord(null)}
          onEdit={(rec) => { setSelectedRecord(null); handleEdit(rec); }}
          onDelete={handleDelete}
          onUpdateStatus={updateStatus}
          onPreviewAttachment={(url, name) => setPreviewDoc({ url, name })}
        />
        {previewDoc && (
          <WarningFileViewerModal
            url={previewDoc.url}
            fileName={previewDoc.name}
            onClose={() => setPreviewDoc(null)}
          />
        )}
      </>
    );
  }

  return (
    <RequestSettingsProvider module="complaints">
    <div className="min-h-screen bg-white p-3 sm:p-4 lg:p-5 font-sans">
      <ComplaintHeader onNew={handleOpenNew} />

      <section aria-label={appUiText("Complaints & Suggestions")} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <ComplaintFilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          filterStatus={filterStatus}
          setFilterStatus={setFilterStatus}
          filterDateOption={filterDateOption}
          setFilterDateOption={setFilterDateOption}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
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
          onExportXLSX={() => exportComplaintXLSX(filtered)}
          onExportPDF={() => exportComplaintsPDF(filtered)}
        />

        <div className="overflow-hidden bg-card">
          <ComplaintTable
            records={filtered}
            loading={loading}
            onSelect={setSelectedRecord}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onUpdateStatus={updateStatus}
            onPreviewAttachment={(url, name) => setPreviewDoc({ url, name })}
          />
        </div>
      </section>

      {previewDoc && (
        <WarningFileViewerModal
          url={previewDoc.url}
          fileName={previewDoc.name}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
    </RequestSettingsProvider>
  );
}
