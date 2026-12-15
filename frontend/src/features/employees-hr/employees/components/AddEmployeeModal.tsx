import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useDeferredTransitions } from "@/hooks/useDeferredTransitions";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import type { Branch, Employee, EmployeeFormState } from "../types";
import { useBranchScope } from "@/context/BranchContext";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { ADD_EMPLOYEE_STEPS, type AddEmployeeStepId } from "./add-employee/types";
import { useAddEmployeeModalData } from "./add-employee/useAddEmployeeModalData";
import { useAddEmployeeAutoSave } from "./add-employee/useAddEmployeeAutoSave";
import { useAddEmployeeBranchSync } from "./add-employee/useAddEmployeeBranchSync";
import { PersonalPhotoCard } from "./add-employee/personal/PersonalPhotoCard";
import { AddEmployeeHeader } from "./add-employee/AddEmployeeHeader";
import { AddEmployeeNavTabs } from "./add-employee/AddEmployeeNavTabs";
import { AddEmployeeTabRouter } from "./add-employee/AddEmployeeTabRouter";
import { AddEmployeeFormFooter } from "./add-employee/AddEmployeeFormFooter";
import { AddEmployeeExportMenu } from "./add-employee/AddEmployeeExportMenu";
import { EmployeeUploadOwnerContext } from "./add-employee/uploadOwnerContext";

interface AddEmployeeModalProps {
  isOpen: boolean;
  isEdit?: boolean;
  /** The employee being edited; uploads are filed under them. Null for a new employee. */
  employeeId?: string | null;
  form: EmployeeFormState;
  setForm: React.Dispatch<React.SetStateAction<EmployeeFormState>>;
  branches: Branch[];
  managers: Employee[];
  submitting: boolean;
  isSuperAdmin?: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  departments?: string[];
  divisions?: string[];
  positions?: string[];
}

export const AddEmployeeModal = memo(function AddEmployeeModal({
  isOpen,
  isEdit = false,
  employeeId = null,
  form,
  setForm,
  submitting,
  isSuperAdmin = true,
  onClose,
  onSubmit,
  departments: passedDepartments,
  divisions: passedDivisions,
  positions: passedPositions,
}: AddEmployeeModalProps) {
  const $ui = useAppUiText();
  const { targetBranch, userBranchId } = useBranchScope();
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);
  const transitionsOn = useDeferredTransitions();
  const [activeTab, setActiveTab] = useState<AddEmployeeStepId>("personal");
  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");
  const formScrollRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);


  const {
    autoSaveEnabled,
    setAutoSaveEnabled,
    autoSaveStatus,
    lastSavedAt,
    availableDraft,
    restoreDraft,
    clearDraft,
    markDirty,
  } = useAddEmployeeAutoSave(isOpen, isEdit, form, setForm);

  const {
    cleanBranches,
    currentBranch,
    currentBranchName,
    workSites,
    currentSiteSelectValue,
    divisions,
    departments,
    positions,
    employeeTypes,
    employeeLevels,
    contractTypes,
    scheduleTemplates,
    rawContractTypes,
    getBranchCode,
    deriveBuHandle,
    buManagers,
    buCeos,
    orgDepartments,
  } = useAddEmployeeModalData(isOpen, form, {
    passedDepartments,
    passedDivisions,
    passedPositions,
  });

  const { handleSelectBranch, handleSelectSite } = useAddEmployeeBranchSync({
    isOpen,
    isSuperAdmin,
    targetBranch,
    userBranchId,
    form,
    setForm,
    cleanBranches,
    workSites,
    currentBranch,
    getBranchCode,
    deriveBuHandle,
    onFieldTouch: markDirty,
  });

  const handleFieldChange = useCallback(
    (field: keyof EmployeeFormState, value: any) => {
      markDirty();
      setForm((prev) => ({ ...prev, [field]: value }));
    },
    [markDirty, setForm]
  );

  const handleClearDraft = useCallback(() => {
    clearDraft();
    setForm((prev) => ({
      ...prev,
      full_name: "",
      first_name: "",
      last_name: "",
      khmer_name: "",
      email: "",
      phone: "",
      work_email: "",
      personal_email: "",
      home_phone: "",
      current_address: "",
      permanent_address: "",
      emergency_contact_name: "",
      emergency_contact_relationship: "",
      emergency_contact_phone: "",
      national_id: "",
      passport_number: "",
      id_card_number: "",
      photo_url: null,
    }));
  }, [clearDraft, setForm]);

  const handleStepClick = (stepId: AddEmployeeStepId) => {
    const currentIdx = ADD_EMPLOYEE_STEPS.findIndex((s) => s.id === activeTab);
    const targetIdx = ADD_EMPLOYEE_STEPS.findIndex((s) => s.id === stepId);
    setSlideDirection(targetIdx >= currentIdx ? "next" : "prev");
    setActiveTab(stepId);
  };

  if (!isOpen) return null;

  const leftOffset = isMobile ? 0 : (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded);

  const modalContent = (
    <EmployeeUploadOwnerContext.Provider value={employeeId}>
      {/* Covers the whole page area below the global bar, so no page content can show through. */}
      <div
        aria-hidden="true"
        className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-0 right-0 bottom-0 z-20 bg-white"
      />
      <div
        className={`fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col bg-white overflow-hidden border-l border-border ${transitionsOn ? "transition-[left] duration-300 ease-in-out" : ""}`}
        style={{ left: leftOffset }}
      >
      {/* Top Header */}
      <AddEmployeeHeader
        isEdit={isEdit}
        onClose={onClose}
        autoSaveEnabled={autoSaveEnabled}
        onToggleAutoSave={setAutoSaveEnabled}
        autoSaveStatus={autoSaveStatus}
        lastSavedAt={lastSavedAt}
        onClearDraft={handleClearDraft}
      />

      {/* Main 2-Column Content Body */}
      <form ref={formScrollRef} onSubmit={onSubmit} className="flex-1 overflow-y-auto bg-white p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-start w-full">
          {/* Left Column: Persistent Avatar & Image Actions */}
          <div className="w-full lg:w-72 shrink-0 flex flex-col items-center lg:sticky lg:top-4">
            <PersonalPhotoCard form={form} onChange={handleFieldChange} />
          </div>

          {/* Right Column: Tab Bar + Active Section + Form Actions */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* Draft Restore Notification Banner */}
            {availableDraft && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in duration-200">
                <div className="flex items-center gap-2 text-amber-900">
                  <i className="ri-draft-line text-base text-amber-600 shrink-0" />
                  <span>{$ui("Found an unsaved draft")}{availableDraft.full_name || availableDraft.first_name
                      ? $ui("for \"{{value0}}\"", { value0: (availableDraft.full_name || availableDraft.first_name) })
                      : ""}{$ui(". Would you like to restore it?")}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={restoreDraft}
                    className="px-3 py-1 bg-primary hover:bg-primary text-primary-foreground font-medium rounded-lg shadow-2xs transition-colors cursor-pointer"
                  >{$ui("Restore Draft")}</button>
                  <button
                    type="button"
                    onClick={clearDraft}
                    className="px-2.5 py-1 bg-white hover:bg-accent text-foreground border border-border rounded-lg transition-colors cursor-pointer"
                  >{$ui("Discard")}</button>
                </div>
              </div>
            )}

            <AddEmployeeNavTabs activeTab={activeTab} onSelectTab={handleStepClick} />

            {/* Tab Content with Smooth Slide Wipe */}
            <div
              key={activeTab}
              className={`w-full ${
                slideDirection === "next" ? "animate-cover-next" : "animate-cover-prev"
              }`}
            >
              <AddEmployeeTabRouter
                activeTab={activeTab}
                form={form}
                onChange={handleFieldChange}
                cleanBranches={cleanBranches}
                currentBranch={currentBranch}
                currentBranchName={currentBranchName}
                workSites={workSites}
                currentSiteSelectValue={currentSiteSelectValue}
                onSelectBranch={handleSelectBranch}
                onSelectSite={handleSelectSite}
                buManagers={buManagers}
                buCeos={buCeos}
                divisions={divisions}
                departments={departments}
                positions={positions}
                employeeTypes={employeeTypes}
                employeeLevels={employeeLevels}
                contractTypes={contractTypes}
                rawContractTypes={rawContractTypes}
                orgDepartments={orgDepartments}
                scheduleTemplates={scheduleTemplates}
              />
            </div>

            <AddEmployeeExportMenu form={form} />
            <AddEmployeeFormFooter
              submitting={submitting}
              onClose={onClose}
              lastSavedAt={lastSavedAt}
              onClearDraft={handleClearDraft}
              isEdit={isEdit}
            />
          </div>
        </div>
      </form>
        <ScrollToTopButton scrollContainerRef={formScrollRef} position="absolute" />
      </div>
    </EmployeeUploadOwnerContext.Provider>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
});
