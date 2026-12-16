import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { useCreateMissionForm } from "../hooks/useCreateMissionForm";
import { CreateMissionEmployeeSection } from "../components/create-mission/CreateMissionEmployeeSection";
import { CreateMissionBasicInfoSection } from "../components/create-mission/CreateMissionBasicInfoSection";
import { CreateMissionOtherEmployeesSection } from "../components/create-mission/CreateMissionOtherEmployeesSection";
import { AddOtherEmployeesModal } from "../components/create-mission/AddOtherEmployeesModal";
import { CreateMissionApproverSection } from "../components/create-mission/CreateMissionApproverSection";
import { CreateMissionAttachmentSection } from "../components/create-mission/CreateMissionAttachmentSection";
import { SECTION_CARD, SECTION_TITLE } from "../components/create-mission/createFormStyles";
import { Button } from "@/shared/components/ui/button";
import { ApprovalPreview } from "@/features/system-admin-audit/approval-flows/ApprovalPreview";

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

  // Full-screen panel like Create Change Status for both Missions and Working Outside.
  useEffect(() => {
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
  }, []);

  const backPath = isWorkingOutside ? "/working-outside" : "/missions";

  const formContent = (
    <div ref={panelRef} tabIndex={-1}
      role="dialog"
      aria-modal={true}
      aria-label={$ui(pageTitle)}
      className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs outline-none"
      style={{ left: isMobile ? 0 : collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded }}>
      {/* Top Header — same as Create Change Status */}
      <div className="flex shrink-0 items-center justify-between border-b border-border bg-white px-6 py-2.5 sm:px-8">
        <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
          {$ui(pageTitle)}
        </h1>
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 text-xs font-medium text-foreground transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-s-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-white px-6 py-4 sm:px-8 sm:py-5"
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
          <section className={`${SECTION_CARD} space-y-4`}>
            <h2 className={`${SECTION_TITLE} mb-5`}>{$ui("CURRENT WORK SITE GPS")}{" "}<span className="text-rose-500">*</span></h2>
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
          <div className={SECTION_CARD}>
            <ApprovalPreview module="mission" employeeId={selectedEmployee?.id ?? ""}>
              <CreateMissionApproverSection
                embedded
                supervisorAvatarUrl={supervisorAvatarUrl}
                displayedSupervisorName={displayedSupervisorName}
                supervisorPosition={supervisorPosition}
                hodAvatarUrl={hodAvatarUrl}
                displayedHodName={displayedHodName}
                hodPosition={hodPosition}
                isSpecificHod={isSpecificHod}
                getApproverInitials={getApproverInitials}
              />
            </ApprovalPreview>
          </div>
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

        {/* Footer Actions — same as Create Change Status (primary first, then Discard) */}
        <div className="pt-3 border-t border-border flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
          >
            {submitting ? (
              <>
                <i className="ri-loader-4-line animate-spin text-base" />
                <span>{$ui("Submitting...")}</span>
              </>
            ) : (
              <>
                <i className="ri-save-line text-base" />
                <span>{isSelfMode ? $ui("Submit Request") : isWorkingOutside ? $ui("Create Working Outside") : $ui("Submit Mission")}</span>
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => navigate(backPath)}
            disabled={submitting}
            className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            <i className="ri-close-line text-base" />
            <span>{$ui("Discard")}</span>
          </Button>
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
          onAddEmployees={(emps) => setSelectedOthers((prev) => [...prev, ...emps])}
          otherSearch={otherSearch}
          setOtherSearch={setOtherSearch}
        />
      )}
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(<>
        <div aria-hidden="true" className="fixed left-0 right-0 bottom-0 top-[calc(5rem+env(safe-area-inset-top,0px))] z-20 bg-white" />
        {formContent}
      </>, document.body)
    : formContent;
}
