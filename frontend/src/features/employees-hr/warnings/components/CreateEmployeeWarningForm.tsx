import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useCallback, useEffect, useLayoutEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDeferredTransitions } from "@/hooks/useDeferredTransitions";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { Button } from "@/shared/components/ui/button";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import type { Employee, NewRecord, Branch } from "../types";
import { useWarningTypeOptions } from "../hooks/useWarningTypeOptions";
import { WarningEmployeeField } from "./WarningEmployeeField";
import { WarningRichTextFields } from "./WarningRichTextFields";
import { WarningAttachmentField } from "./WarningAttachmentField";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface CreateEmployeeWarningFormProps {
  onBack: () => void;
  employees: Employee[];
  branches: Branch[];
  newRecord: NewRecord;
  setNewRecord: React.Dispatch<React.SetStateAction<NewRecord>>;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
  isSuperAdmin?: boolean;
  activeBranchId?: string | null;
}

const selectClass =
  "w-full h-[36px] px-3.5 rounded-[6px] bg-white dark:bg-background border border-slate-200 dark:border-border text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8";

export const CreateEmployeeWarningForm = memo(function CreateEmployeeWarningForm({
  onBack,
  employees,
  newRecord,
  setNewRecord,
  saving,
  onSubmit,
  activeBranchId,
}: CreateEmployeeWarningFormProps) {
  const $ui = useAppUiText();
  const titleId = useId();
  const warningTypeId = useId();
  const warningDateId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const formScrollRef = useRef<HTMLFormElement>(null);
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);
  const [sidebarWidth, setSidebarWidth] = useState(() =>
    window.innerWidth < SIDEBAR_BREAKPOINT ? 0 : (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded)
  );
  const transitionsOn = useDeferredTransitions();
  const { options: warningTypeOptions } = useWarningTypeOptions();

  const savingRef = useRef(saving);
  savingRef.current = saving;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const sidebar = document.getElementById("workspace-sidebar");
    if (!sidebar) return;
    const update = () => {
      setSidebarWidth(window.innerWidth < SIDEBAR_BREAKPOINT ? 0 : (sidebar.offsetWidth || (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded)));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(sidebar);
    return () => observer.disconnect();
  }, [collapsed]);

  useLayoutEffect(() => {
    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingRef.current) onBackRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    requestAnimationFrame(() => dialogRef.current?.focus());

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, []);

  const handleFieldChange = useCallback(
    (field: keyof NewRecord, value: any) => {
      setNewRecord((prev) => ({ ...prev, [field]: value }));
    },
    [setNewRecord]
  );

  const leftOffset = isMobile ? 0 : sidebarWidth;
  const modalContent = (
    <>
      <div
        aria-hidden="true"
        className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-0 right-0 bottom-0 z-20 bg-white"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`change-status-form fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs outline-none ${transitionsOn ? "transition-[left] duration-300 ease-in-out" : ""}`}
        style={{ left: leftOffset }}
      >
        <div className="flex min-w-0 items-center justify-between gap-4 px-6 sm:px-8 py-2.5 border-b border-border bg-white">
          <h1 id={titleId} className="text-base sm:text-lg font-bold text-foreground tracking-tight truncate">
            {newRecord.id ? $ui("Edit Employee Warning") : $ui("Create Employee Warning")}
          </h1>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0"
          >
            <i className="ri-arrow-left-s-line text-sm" />
            <span>{$ui("Back")}</span>
          </button>
        </div>

        <form ref={formScrollRef} onSubmit={onSubmit} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-6 py-4 sm:px-8 sm:py-5">
          <div className="w-full space-y-4">
            {/* 1. EMPLOYEE INFO */}
            <WarningEmployeeField
              employees={employees}
              newRecord={newRecord}
              handleFieldChange={handleFieldChange}
              activeBranchId={activeBranchId}
            />

            {/* 2. WARNING INFO */}
            <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
              <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("WARNING INFO")}</h3>

              <div className="space-y-[14px]">
                <FieldRow label="Warning Type" required htmlFor={warningTypeId}>
                  <div className="relative">
                    <select
                      id={warningTypeId}
                      required
                      value={newRecord.warning_type || newRecord.type}
                      onChange={(e) => {
                        handleFieldChange("warning_type", e.target.value);
                        handleFieldChange("type", e.target.value);
                        if (!newRecord.title) handleFieldChange("title", `${e.target.value} Notice`);
                      }}
                      className={selectClass}
                    >
                      <option value=""></option>
                      {warningTypeOptions.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
                  </div>
                </FieldRow>

                <FieldRow label="Warning Date" required htmlFor={warningDateId}>
                  <DatePickerDMY
                    id={warningDateId}
                    required
                    value={newRecord.warning_date || newRecord.incident_date}
                    onChange={(iso) => {
                      handleFieldChange("warning_date", iso);
                      handleFieldChange("incident_date", iso);
                    }}
                    className="w-full h-[36px] px-3.5 border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
                  />
                </FieldRow>

                <WarningRichTextFields
                  newRecord={newRecord}
                  handleFieldChange={handleFieldChange}
                />
              </div>
            </div>

            {/* 3. ATTACHMENT INFO */}
            <WarningAttachmentField
              newRecord={newRecord}
              handleFieldChange={handleFieldChange}
            />

            {/* Footer Actions */}
            <div className="pt-3 border-t border-border flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                size="lg"
                disabled={saving}
                className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
              >
                {saving ? (
                  <>
                    <i className="ri-loader-4-line animate-spin text-base" />
                    <span>{$ui("Saving...")}</span>
                  </>
                ) : (
                  <>
                    <i className="ri-save-line text-base" />
                    <span>{$ui("Save")}</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={onBack}
                disabled={saving}
                className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                <i className="ri-close-line text-base" />
                <span>{$ui("Discard")}</span>
              </Button>
            </div>
          </div>
        </form>
        <ScrollToTopButton scrollContainerRef={formScrollRef} position="absolute" />
      </div>
    </>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
});
