import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useCallback, useEffect, useMemo } from "react";
import type { EmployeeExit, ExitFormState } from "../types";
import { useExitEmployeeSearch } from "../hooks/useExitEmployeeSearch";
import { useExitFormOptions } from "../hooks/useExitFormOptions";
import { calculateExitNoticePeriod } from "../utils/noticePeriodUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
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
  onSubmit: (e: React.FormEvent) => void;
  onUploadDocument: (file: File) => Promise<{ url: string; name: string } | null>;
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

  const currentEmpName = editing?.employees
    ? formatKhmerFullName(editing.employees)
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      style={{ background: "rgba(15,23,42,0.55)", backdropFilter: "blur(6px)" }}
      onClick={() => !saving && onClose()}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-muted border-b border-border flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="text-base font-black text-foreground">
              {editing ? $ui("Edit Exit Requirement Form") : $ui("Exit Requirement Form")}
            </h3>
            {(selectedEmp?.branches?.name || editing?.employees?.branches?.name) ? (
              <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">{$ui("Business Unit:")}<span className="text-primary font-bold">{selectedEmp?.branches?.name || editing?.employees?.branches?.name}</span>
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground font-medium mt-0.5">{$ui("All Business Units")}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={onSubmit} className="flex flex-col overflow-hidden flex-1">
          <div className="overflow-y-auto flex-1 px-6 py-5 space-y-6">
            <ExitEmployeeSection
              form={form}
              onChange={handleChange}
              results={results}
              searching={searching}
              onSearch={handleSearchEmployees}
              editing={Boolean(editing)}
              currentEmployeeName={currentEmpName}
            />

            <ExitInfoSection
              form={form}
              onChange={handleChange}
              exitTypes={exitTypes}
              reasonTypes={reasonTypes}
              noticeValidation={noticeValidation}
              onApplyMinDate={(d) => handleChange("last_working_day", d)}
            />

            <ExitContractSection form={form} onChange={handleChange} />
            <ExitSeveranceSection form={form} onChange={handleChange} />
            <ExitAttachmentSection form={form} onChange={handleChange} onUploadDocument={onUploadDocument} />
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 bg-muted border-t border-border flex items-center justify-between flex-shrink-0">
            <p className="text-[11px] text-muted-foreground">{$ui("Employee status will be set to")}<span className="font-bold text-rose-600">{$ui("Inactive")}</span>{$ui("upon saving")}</p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 text-xs font-bold text-foreground hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >{$ui("Cancel")}</button>
              <button
                type="submit"
                disabled={saving || !form.employee_id}
                className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-50"
                style={{ background: "#253C7D" }}
              >
                {saving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                <i className="ri-check-line text-sm" />
                {editing ? $ui("Save Changes") : $ui("Submit Exit Form")}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
});
