import React, { useMemo } from "react";
import type { Candidate } from "../../types";
import { countFilledFields } from "./edit-hiring/hiringFormDefaults";
import { useHiringFormState } from "./edit-hiring/useHiringFormState";
import { useHiringAutoSave } from "./edit-hiring/useHiringAutoSave";
import { EditHiringModalHeader } from "./edit-hiring/EditHiringModalHeader";
import { EditHiringPersonalTab } from "./edit-hiring/EditHiringPersonalTab";
import { EditHiringOrgTab } from "./edit-hiring/EditHiringOrgTab";
import { EditHiringTermsTab } from "./edit-hiring/EditHiringTermsTab";
import { EditHiringCompTab } from "./edit-hiring/EditHiringCompTab";
import { EditHiringContactTab } from "./edit-hiring/EditHiringContactTab";
import { EditHiringModalFooter } from "./edit-hiring/EditHiringModalFooter";

interface EditHiringInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: Candidate;
  onSaved: (updatedCandidate: Partial<Candidate>) => void;
}

export const EditHiringInfoModal: React.FC<EditHiringInfoModalProps> = ({
  isOpen,
  onClose,
  candidate,
  onSaved,
}) => {
  const {
    formData,
    isDirtyRef,
    handleChange,
    handleSelectBranch,
    handleSelectSite,
    cleanBranches,
    currentBranch,
    currentBranchName,
    workSites,
    currentSiteSelectValue,
    buManagers,
    buCeos,
  } = useHiringFormState(isOpen, candidate);

  const {
    activeTab,
    currentStepIndex,
    saving,
    autoSaveEnabled,
    autoSaveStatus,
    lastSavedAt,
    handleTabChange,
    goToNextStep,
    goToPrevStep,
    handleSave,
    handleCloseModal,
    toggleAutoSave,
  } = useHiringAutoSave({
    isOpen,
    candidate,
    formData,
    isDirtyRef,
    onSaved,
    onClose,
  });

  const filledCount = useMemo(() => countFilledFields(formData), [formData]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <EditHiringModalHeader
          candidate={candidate}
          filledCount={filledCount}
          autoSaveStatus={autoSaveStatus}
          autoSaveEnabled={autoSaveEnabled}
          onToggleAutoSave={toggleAutoSave}
          onClose={handleCloseModal}
          activeTab={activeTab}
          onSelectTab={handleTabChange}
          currentStepIndex={currentStepIndex}
        />

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === "personal" && (
            <EditHiringPersonalTab
              candidate={candidate}
              formData={formData}
              onChange={handleChange}
            />
          )}

          {activeTab === "org" && (
            <EditHiringOrgTab
              formData={formData}
              onChange={handleChange}
              cleanBranches={cleanBranches}
              currentBranch={currentBranch}
              currentBranchName={currentBranchName}
              workSites={workSites}
              currentSiteSelectValue={currentSiteSelectValue}
              onSelectBranch={handleSelectBranch}
              onSelectSite={handleSelectSite}
            />
          )}

          {activeTab === "terms" && (
            <EditHiringTermsTab
              formData={formData}
              onChange={handleChange}
              buManagers={buManagers}
              buCeos={buCeos}
            />
          )}

          {activeTab === "compensation" && (
            <EditHiringCompTab
              formData={formData}
              onChange={handleChange}
            />
          )}

          {activeTab === "contact" && (
            <EditHiringContactTab
              formData={formData}
              onChange={handleChange}
            />
          )}

          <EditHiringModalFooter
            currentStepIndex={currentStepIndex}
            autoSaveEnabled={autoSaveEnabled}
            lastSavedAt={lastSavedAt}
            saving={saving}
            onPrevStep={goToPrevStep}
            onNextStep={goToNextStep}
            onClose={handleCloseModal}
          />
        </form>
      </div>
    </div>
  );
};
