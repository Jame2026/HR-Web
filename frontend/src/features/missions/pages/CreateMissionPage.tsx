import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { useCreateMissionForm } from "../hooks/useCreateMissionForm";
import { CreateMissionEmployeeSection } from "../components/create-mission/CreateMissionEmployeeSection";
import { CreateMissionBasicInfoSection } from "../components/create-mission/CreateMissionBasicInfoSection";
import { CreateMissionOtherEmployeesSection } from "../components/create-mission/CreateMissionOtherEmployeesSection";
import { AddOtherEmployeesModal } from "../components/create-mission/AddOtherEmployeesModal";
import { CreateMissionApproverSection } from "../components/create-mission/CreateMissionApproverSection";
import { CreateMissionAttachmentSection } from "../components/create-mission/CreateMissionAttachmentSection";

export default function CreateMissionPage() {
  const $ui = useAppUiText();
  const {
    navigate,
    isSelfMode,
    isMissionRequest,
    isWorkingOutside,
    pageTitle,
    employees,
    loadingEmployees,
    shouldLoadEmployees,
    setShouldLoadEmployees,
    selectedEmpId,
    setSelectedEmpId,
    empSearch,
    setEmpSearch,
    isEmpDropdownOpen,
    setIsEmpDropdownOpen,
    empDropdownRef,
    activeMissionTypes,
    missionType,
    setMissionType,
    missionFor,
    setMissionFor,
    subject,
    setSubject,
    fromTime,
    setFromTime,
    toTime,
    setToTime,
    fromDate,
    toDate,
    totalDays,
    setTotalDays,
    detail,
    setDetail,
    remark,
    setRemark,
    workLocation,
    locating,
    captureWorkLocation,
    selectedOthers,
    setSelectedOthers,
    isAddOtherModalOpen,
    setIsAddOtherModalOpen,
    otherSearch,
    setOtherSearch,
    attachmentFile,
    setAttachmentFile,
    isDragOver,
    setIsDragOver,
    fileInputRef,
    showSalary,
    setShowSalary,
    submitting,
    selectedEmployee,
    selectedEmpName,
    supervisorName,
    headOfDepartmentName,
    supervisorAvatarUrl,
    supervisorPosition,
    hodAvatarUrl,
    hodPosition,
    displayedSupervisorName,
    displayedHodName,
    isSpecificHod,
    filteredDropdownEmployees,
    handleFromDateChange,
    handleToDateChange,
    handleSubmit,
    getApproverInitials,
  } = useCreateMissionForm();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <h1 className="text-xl font-normal text-foreground tracking-tight">
          {$ui(pageTitle)}
        </h1>
        <button
          type="button"
          onClick={() => navigate(isWorkingOutside ? "/working-outside" : "/missions")}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-medium rounded transition-colors cursor-pointer border border-input/80 shadow-2xs"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-8 bg-white border border-border rounded-lg p-6 sm:p-8 shadow-xs"
      >
        {/* Section 1: EMPLOYEE INFO */}
        <CreateMissionEmployeeSection
          isSelfMode={isSelfMode}
          selectedEmpId={selectedEmpId}
          setSelectedEmpId={setSelectedEmpId}
          selectedEmpName={selectedEmpName}
          isEmpDropdownOpen={isEmpDropdownOpen}
          setIsEmpDropdownOpen={setIsEmpDropdownOpen}
          empDropdownRef={empDropdownRef}
          empSearch={empSearch}
          setEmpSearch={setEmpSearch}
          filteredDropdownEmployees={filteredDropdownEmployees}
          loadingEmployees={loadingEmployees}
          shouldLoadEmployees={shouldLoadEmployees}
          setShouldLoadEmployees={setShouldLoadEmployees}
          selectedEmployee={selectedEmployee}
          supervisorName={supervisorName}
          headOfDepartmentName={headOfDepartmentName}
          showSalary={showSalary}
          setShowSalary={setShowSalary}
        />

        {/* Section 2: BASIC INFORMATION */}
        <CreateMissionBasicInfoSection
          isWorkingOutside={isWorkingOutside}
          activeMissionTypes={activeMissionTypes}
          missionType={missionType}
          setMissionType={setMissionType}
          missionFor={missionFor}
          setMissionFor={setMissionFor}
          subject={subject}
          setSubject={setSubject}
          fromDate={fromDate}
          toDate={toDate}
          onFromDateChange={handleFromDateChange}
          onToDateChange={handleToDateChange}
          fromTime={fromTime}
          setFromTime={setFromTime}
          toTime={toTime}
          setToTime={setToTime}
          totalDays={totalDays}
          setTotalDays={setTotalDays}
          detail={detail}
          setDetail={setDetail}
          remark={remark}
          setRemark={setRemark}
        />

        {isWorkingOutside && (
          <section className="space-y-4 pt-6 border-t border-border">
            <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("CURRENT WORK SITE GPS")}{" "}<span className="text-rose-500">*</span></h2>
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <button type="button" onClick={captureWorkLocation} disabled={locating} className="px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold disabled:opacity-50">
                {locating ? $ui("Getting location...") : workLocation.latitude == null ? $ui("Capture Current GPS") : $ui("Refresh GPS Location")}
              </button>
              <span className="text-xs text-foreground">
                {workLocation.latitude == null ? $ui("Capture your current site location.") : $ui("{{value0}} ({{value1}}, {{value2}}; ±{{value3}}m)", { value0: (workLocation.address), value1: (workLocation.latitude), value2: (workLocation.longitude), value3: (workLocation.accuracyM) })}
              </span>
            </div>
          </section>
        )}

        {/* Section 3: EMPLOYEE ON MISSION */}
        <CreateMissionOtherEmployeesSection
          isWorkingOutside={isWorkingOutside}
          selectedOthers={selectedOthers}
          onOpenAddModal={() => setIsAddOtherModalOpen(true)}
          onRemoveEmployee={(id) => setSelectedOthers((prev) => prev.filter((o) => o.id !== id))}
        />

        {isMissionRequest && (
          <CreateMissionApproverSection
            supervisorAvatarUrl={supervisorAvatarUrl}
            displayedSupervisorName={displayedSupervisorName}
            supervisorPosition={supervisorPosition}
            hodAvatarUrl={hodAvatarUrl}
            displayedHodName={displayedHodName}
            hodPosition={hodPosition}
            isSpecificHod={isSpecificHod}
            getApproverInitials={getApproverInitials}
          />
        )}

        {/* Section 5: ATTACHMENT INFO */}
        <CreateMissionAttachmentSection
          required={isWorkingOutside}
          attachmentFile={attachmentFile}
          setAttachmentFile={setAttachmentFile}
          isDragOver={isDragOver}
          setIsDragOver={setIsDragOver}
          fileInputRef={fileInputRef}
        />

        {/* Section 6: Action Buttons */}
        <div className="pt-6 border-t border-border flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate(isWorkingOutside ? "/working-outside" : "/missions")}
            className="px-4 py-2 border border-input text-foreground text-xs font-semibold rounded-md hover:bg-accent cursor-pointer shadow-2xs"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2 bg-[#0284c7] hover:bg-sky-700 text-white text-xs font-semibold rounded-md shadow-sm disabled:opacity-50 cursor-pointer transition-colors"
          >
            {submitting ? $ui("Submitting...") : isSelfMode ? $ui("Submit Request") : isWorkingOutside ? $ui("Create Working Outside") : $ui("Submit Mission")}
          </button>
        </div>
      </form>

      {/* Peer Employee Selection Modal */}
      <AddOtherEmployeesModal
        isOpen={isAddOtherModalOpen}
        onClose={() => setIsAddOtherModalOpen(false)}
        employees={employees}
        mainEmployeeId={selectedEmpId}
        selectedOthers={selectedOthers}
        onAddEmployee={(emp) => setSelectedOthers((prev) => [...prev, emp])}
        otherSearch={otherSearch}
        setOtherSearch={setOtherSearch}
      />
    </div>
  );
}
