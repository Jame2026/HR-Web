import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useCallback, useEffect, useId, useRef } from "react";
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
  const { options: warningTypeOptions } = useWarningTypeOptions();

  const savingRef = useRef(saving);
  savingRef.current = saving;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    window.scrollTo({ top: 0 });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingRef.current) onBackRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleFieldChange = useCallback(
    (field: keyof NewRecord, value: any) => {
      setNewRecord((prev) => ({ ...prev, [field]: value }));
    },
    [setNewRecord]
  );

  return (
    <div className="change-status-form min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-display text-xs">
      <div className="flex min-w-0 items-center justify-between gap-4 pt-1 pb-4">
        <h1 id={titleId} className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground truncate">
          {newRecord.id ? $ui("Edit Employee Warning") : $ui("Create Employee Warning")}
        </h1>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form onSubmit={onSubmit} className="w-full space-y-4">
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
            <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="px-4 text-xs font-semibold shadow-sm"
              >
                {saving ? (
                  <>
                    <i className="ri-loader-4-line animate-spin text-sm" />
                    <span>{$ui("Saving...")}</span>
                  </>
                ) : (
                  <>
                    <i className="ri-save-line text-sm" />
                    <span>{$ui("Save")}</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onBack}
                disabled={saving}
                className="px-4 text-xs font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                <i className="ri-close-line text-sm" />
                <span>{$ui("Discard")}</span>
              </Button>
            </div>
          </div>
      </form>
    </div>
  );
});
