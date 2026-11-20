import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { useCreateMissionForm } from "../hooks/useCreateMissionForm";
import { CreateMissionEmployeeSection } from "../components/create-mission/CreateMissionEmployeeSection";
import { CreateMissionBasicInfoSection } from "../components/create-mission/CreateMissionBasicInfoSection";
import { CreateMissionOtherEmployeesSection } from "../components/create-mission/CreateMissionOtherEmployeesSection";
import { AddOtherEmployeesModal } from "../components/create-mission/AddOtherEmployeesModal";
import { CreateMissionApproverSection } from "../components/create-mission/CreateMissionApproverSection";
import { CreateMissionAttachmentSection } from "../components/create-mission/CreateMissionAttachmentSection";

export default function CreateMissionPage() {
  const $ui = useAppUiText();
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < SIDEBAR_BREAKPOINT);
  const panelRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!isWorkingOutside) return;
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = requestAnimationFrame(() => panelRef.current?.focus());
    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("resize", handleResize);
      document.body.style.overflow = previousOverflow;
    };
  }, [isWorkingOutside]);

  const formContent = (
    <div ref={panelRef} tabIndex={isWorkingOutside ? -1 : undefined}
      role={isWorkingOutside ? "dialog" : undefined}
      aria-modal={isWorkingOutside ? true : undefined}
      aria-label={isWorkingOutside ? $ui(pageTitle) : undefined}
      className={isWorkingOutside
      ? "fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs"
      : "max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-6"}
      style={isWorkingOutside ? { left: isMobile ? 0 : collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded } : undefined}>
      {/* Top Header */}
      <div className={isWorkingOutside
        ? "flex shrink-0 items-center justify-between border-b border-border bg-white px-6 py-2.5 sm:px-8"
        : "flex items-center justify-between pb-2 border-b border-border"}>
        <h1 className={isWorkingOutside ? "text-base font-bold tracking-tight text-foreground sm:text-lg" : "text-xl font-normal text-foreground tracking-tight"}>
          {$ui(pageTitle)}
        </h1>
        <button
          type="button"
          onClick={() => navigate(isWorkingOutside ? "/working-outside" : "/missions")}
          className="inline-flex items-center gap-1.5 rounded border border-input bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-slate-200"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className={isWorkingOutside
          ? "min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-white px-6 py-4 sm:px-8 sm:py-5"
          : "space-y-8 bg-white border border-border rounded-lg p-6 sm:p-8 shadow-xs"}
      >
        {/* Section 1: EMPLOYEE INFO */}
        <CreateMissionEmployeeSection
          isWorkingOutside={isWorkingOutside}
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

        {!isWorkingOutside && <CreateMissionBasicInfoSection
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
        />}

        {isWorkingOutside && (
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="mb-5 text-sm font-bold uppercase tracking-wider text-[#0284c7]">{$ui("CURRENT WORK SITE GPS")}{" "}<span className="text-rose-500">*</span></h2>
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

        {/* Section 3: EMPLOYEE ON MISSION (Missions only) */}
        {!isWorkingOutside && (
          <CreateMissionOtherEmployeesSection
            isWorkingOutside={isWorkingOutside}
            selectedOthers={selectedOthers}
            onOpenAddModal={() => setIsAddOtherModalOpen(true)}
            onRemoveEmployee={(id) => setSelectedOthers((prev) => prev.filter((o) => o.id !== id))}
          />
        )}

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
        <div className={isWorkingOutside
          ? "flex flex-wrap items-center gap-3 border-t border-border pt-3"
          : "pt-6 border-t border-border flex items-center justify-end gap-3"}>
          <button
            type="button"
            onClick={() => navigate(isWorkingOutside ? "/working-outside" : "/missions")}
            className={isWorkingOutside
              ? "min-w-[12.5rem] rounded-md border border-input bg-muted px-6 py-2.5 text-sm font-semibold text-foreground shadow-sm hover:bg-slate-200"
              : "px-4 py-2 border border-input text-foreground text-xs font-semibold rounded-md hover:bg-accent cursor-pointer shadow-2xs"}
          >{$ui(isWorkingOutside ? "Discard" : "Cancel")}</button>
          <button
            type="submit"
            disabled={submitting}
            className={isWorkingOutside
              ? "min-w-[12.5rem] rounded-md bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
              : "px-6 py-2 bg-[#0284c7] hover:bg-sky-700 text-white text-xs font-semibold rounded-md shadow-sm disabled:opacity-50 cursor-pointer transition-colors"}
          >
            {submitting ? $ui("Submitting...") : isSelfMode ? $ui("Submit Request") : isWorkingOutside ? $ui("Create Working Outside") : $ui("Submit Mission")}
          </button>
        </div>
      </form>

      {/* Peer Employee Selection Modal */}
      {!isWorkingOutside && (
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
      )}
    </div>
  );

  return isWorkingOutside && typeof document !== "undefined"
    ? createPortal(<>
        <div aria-hidden="true" className="fixed left-0 right-0 bottom-0 top-[calc(5rem+env(safe-area-inset-top,0px))] z-20 bg-white" />
        {formContent}
      </>, document.body)
    : formContent;
}
