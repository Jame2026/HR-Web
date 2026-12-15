import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useLayoutEffect, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDeferredTransitions } from "@/hooks/useDeferredTransitions";
import { createPortal } from "react-dom";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { Button } from "@/shared/components/ui/button";
import type { EmployeeExit, ExitFormState } from "../types";
import { useExitEmployeeSearch } from "../hooks/useExitEmployeeSearch";
import { useExitFormOptions } from "../hooks/useExitFormOptions";
import { calculateExitNoticePeriod } from "../utils/noticePeriodUtils";
import { getLeaveEmployeeName } from "@/features/leave-holidays/leave/utils/leaveDisplayUtils";
import { ChangeStatusEmployeeSummary } from "@/features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSummary";
import { ExitEmployeeSection } from "./modal/ExitEmployeeSection";
import { ExitInfoSection } from "./modal/ExitInfoSection";
import { ExitContractSection } from "./modal/ExitContractSection";
import { ExitSeveranceSection } from "./modal/ExitSeveranceSection";
import { ExitAttachmentSection } from "./modal/ExitAttachmentSection";

interface ExitFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing: EmployeeExit | null;
  form: ExitFormState;
  setForm: React.Dispatch<React.SetStateAction<ExitFormState>>;
  saving: boolean;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void;
  onUploadDocument: (file: File, employeeId?: string | null) => Promise<{ url: string; name: string } | null>;
  branchId: string | null;
  branchName: string | null;
}

export const ExitFormModal = memo(function ExitFormModal({
  isOpen,
  onClose,
  editing,
  form,
  setForm,
  saving,
  onSubmit,
  onUploadDocument,
}: ExitFormModalProps) {
  const $ui = useAppUiText();
  const { results, searching, search } = useExitEmployeeSearch();
  const { exitTypes, reasonTypes, refreshOptions } = useExitFormOptions();
  const { collapsed } = useSidebar();
  const [sidebarWidth, setSidebarWidth] = useState(() => (window.innerWidth < SIDEBAR_BREAKPOINT ? 0 : (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded)));
  const dialogRef = useRef<HTMLDivElement>(null);
  const formScrollRef = useRef<HTMLFormElement>(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);
  const transitionsOn = useDeferredTransitions();

  const handleChange = useCallback((field: keyof ExitFormState, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, [setForm]);

  const handleSearchEmployees = useCallback((q: string) => {
    search(q);
  }, [search]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Track the sidebar's real rendered width (it expands on hover even when collapsed),
  // so the modal never slides under the sidebar and clips its header.
  useEffect(() => {
    const sidebar = document.getElementById("workspace-sidebar");
    if (!sidebar) return;
    const update = () => {
      if (window.innerWidth < SIDEBAR_BREAKPOINT) {
        setSidebarWidth(0);
      } else {
        setSidebarWidth(sidebar.offsetWidth || (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded));
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(sidebar);
    return () => observer.disconnect();
  }, [collapsed]);


  useEffect(() => {
    if (isOpen) {
      search("");
      refreshOptions();
    }
  }, [isOpen, search, refreshOptions]);

  // The form state lives in the page, so each keystroke re-renders with a new onClose.
  // Reading both through refs keeps the effect below from stealing input focus.
  const savingRef = useRef(saving); savingRef.current = saving;
  const onCloseRef = useRef(onClose); onCloseRef.current = onClose;

  // A layout effect locks the page before the panel's first paint, so the page behind
  // never gets a frame where it is still scrollable while the panel is already drawn.
  useLayoutEffect(() => {
    if (!isOpen) return;

    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingRef.current) onCloseRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    requestAnimationFrame(() => dialogRef.current?.focus());

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [isOpen]);

  const selectedEmp = results.find((r) => r.id === form.employee_id);
  const empStartDate =
    editing?.employees?.start_date ||
    editing?.employees?.join_date ||
    editing?.employees?.contract_effective_date ||
    selectedEmp?.start_date ||
    selectedEmp?.join_date ||
    selectedEmp?.contract_effective_date;

  const empContractType =
    form.contract_type ||
    selectedEmp?.contract_type ||
    editing?.employees?.contract_type ||
    "";

  const noticeValidation = useMemo(() => {
    return calculateExitNoticePeriod(empStartDate, empContractType, form.last_working_day);
  }, [empStartDate, empContractType, form.last_working_day]);

  if (!isOpen) return null;

  // Same name formatting as the Leave picker, so the collapsed field matches across modules.
  const currentEmpName = editing?.employees ? getLeaveEmployeeName(editing.employees) : undefined;

  // Directory rows carry the full employee record; the edit payload is the fallback
  // when the employee is no longer listed in the directory.
  const summaryEmployee = selectedEmp ?? editing?.employees ?? null;

  const businessUnit = selectedEmp?.branches?.name || editing?.employees?.branches?.name;
  const leftOffset = isMobile ? 0 : sidebarWidth;

  const modalContent = (
    <>
      {/* Covers the whole page area below the global bar, so no page content can show through. */}
      <div
        aria-hidden="true"
        className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-0 right-0 bottom-0 z-20 bg-white"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={editing ? $ui("Edit Exit Requirement Form") : $ui("Exit Requirement Form")}
        tabIndex={-1}
        className={`change-status-form fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs outline-none ${transitionsOn ? "transition-[left] duration-300 ease-in-out" : ""}`}
        style={{ left: leftOffset }}
      >
      <div className="flex min-w-0 items-center justify-between gap-4 px-6 sm:px-8 py-2.5 border-b border-border bg-white overflow-hidden">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight truncate">
            {editing ? $ui("Edit Exit Requirement Form") : $ui("Exit Requirement Form")}
          </h1>
          <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
            {$ui("Business Unit:")} <span className="text-primary font-bold">{businessUnit || $ui("All Business Units")}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0"
        >
          <i className="ri-arrow-left-s-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form
        ref={formScrollRef}
        onSubmit={onSubmit}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-6 py-4 sm:px-8 sm:py-5"
      >
        <div className="w-full space-y-4">
          <ExitEmployeeSection
            form={form}
            onChange={handleChange}
            results={results}
            searching={searching}
            onSearch={handleSearchEmployees}
            editing={Boolean(editing)}
            currentEmployeeName={currentEmpName}
          />

          {summaryEmployee && <ChangeStatusEmployeeSummary employee={summaryEmployee} />}

          <ExitInfoSection form={form} onChange={handleChange} exitTypes={exitTypes} reasonTypes={reasonTypes} noticeValidation={noticeValidation} onApplyMinDate={(d) => handleChange("last_working_day", d)} />

          <ExitContractSection form={form} onChange={handleChange} />
          <ExitSeveranceSection form={form} onChange={handleChange} />
          <ExitAttachmentSection form={form} onChange={handleChange} onUploadDocument={onUploadDocument} />

          {/* Footer Actions */}
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              size="lg"
              disabled={saving || !form.employee_id}
              className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
            >
              {saving ? (
                <>
                  <i className="ri-loader-4-line animate-spin text-base" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-check-line text-base" />
                  <span>{editing ? $ui("Save Changes") : $ui("Submit Exit Form")}</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onClose}
              disabled={saving}
              className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <i className="ri-close-line text-base" />
              <span>{$ui("Cancel")}</span>
            </Button>
            <p className="text-[11px] text-muted-foreground sm:ml-auto">
              {$ui("Employee status will be set to")} <span className="font-bold text-rose-600">{$ui("Inactive")}</span> {$ui("upon saving")}
            </p>
          </div>
        </div>
        </form>
        <ScrollToTopButton scrollContainerRef={formScrollRef} position="absolute" />
      </div>
    </>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
});
