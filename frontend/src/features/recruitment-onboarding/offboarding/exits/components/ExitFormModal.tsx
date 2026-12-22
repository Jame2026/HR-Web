import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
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

  const handleChange = useCallback((field: keyof ExitFormState, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, [setForm]);

  const handleSearchEmployees = useCallback((q: string) => {
    search(q);
  }, [search]);

  useEffect(() => {
    if (isOpen) {
      search("");
      refreshOptions();
    }
  }, [isOpen, search, refreshOptions]);

  const savingRef = useRef(saving); savingRef.current = saving;
  const onCloseRef = useRef(onClose); onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    window.scrollTo({ top: 0 });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingRef.current) onCloseRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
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

  return (
    <div className="change-status-form min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-display text-xs">
      <div className="flex min-w-0 items-center justify-between gap-4 pt-1 pb-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground truncate">
            {editing ? $ui("Edit Exit Requirement Form") : $ui("Exit Requirement Form")}
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form onSubmit={onSubmit} className="w-full space-y-4">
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
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={saving || !form.employee_id}
              className="px-4 text-xs font-semibold shadow-sm"
            >
              {saving ? (
                <>
                  <i className="ri-loader-4-line animate-spin text-sm" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <span>{$ui("Save")}</span>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={saving}
              className="px-4 text-xs font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <span>{$ui("Cancel")}</span>
            </Button>
            <p className="text-[11px] text-muted-foreground sm:ml-auto">
              {$ui("Employee status will be set to")} <span className="font-bold text-rose-600">{$ui("Inactive")}</span> {$ui("upon saving")}
            </p>
          </div>
        </div>
      </form>
    </div>
  );
});
