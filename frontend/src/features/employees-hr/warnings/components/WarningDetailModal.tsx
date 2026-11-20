import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useEffect } from "react";
import type { DisciplinaryRecord } from "../types";
import { WarningDetailBody } from "./WarningDetailBody";
import { formatDateDMY } from "../utils/formatters";
import { exportWarningLetterPdf } from "../exports";
import { asResult } from "@/shared/api/recordLookups";
import { fetchEmployeeById } from "@/features/employees-hr/employees/services/employeeLookup";

interface WarningDetailModalProps {
  record: DisciplinaryRecord | null;
  onClose: () => void;
  onDelete?: (record: DisciplinaryRecord) => void;
}

export const WarningDetailModal = memo(function WarningDetailModal({
  record,
  onClose,
  onDelete,
}: WarningDetailModalProps) {
  const $ui = useAppUiText();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!record?.employee_id) return;
    let active = true;
    asResult(fetchEmployeeById(record.employee_id))
      .then(({ data }) => {
        if (active && data) setProfile(data);
      });
    return () => {
      active = false;
    };
  }, [record?.employee_id]);

  if (!record) return null;

  const formattedDate = formatDateDMY(record.warning_date || record.incident_date);
  const isVoided =
    record.status === "voided" ||
    record.status === "void" ||
    (record.remark && record.remark.includes("[VOIDED]"));

  const handlePrint = () => {
    try {
      exportWarningLetterPdf(record, profile);
    } catch {
      window.print();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-muted border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center text-lg font-bold shadow-xs shrink-0">
              <i className="ri-file-warning-line" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-foreground">{$ui("Employee Warning Detail")}</h3>
                {isVoided ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-200 text-foreground border border-input">{$ui("Voided")}</span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#20B2AA] text-white">{$ui("Recorded")}</span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground font-medium mt-0.5">{$ui("Issued on")}{formattedDate}{" "}{$ui("&bull; Recorded by")}{" "}{record.created_by || $ui("HR Admin")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Content Body */}
        <WarningDetailBody record={record} />

        {/* Footer */}
        <div className="px-6 py-3.5 bg-muted border-t border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {onDelete && (
              <button
                type="button"
                onClick={async () => {
                  if (await confirmAction(appUiText("Are you sure you want to delete this warning record?"))) {
                    onDelete(record);
                    onClose();
                  }
                }}
                className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              >
                <i className="ri-delete-bin-line mr-1" />{$ui("Delete")}</button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 text-xs font-semibold text-foreground bg-white border border-border hover:bg-accent rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <i className="ri-printer-line text-muted-foreground" />{$ui("Print / PDF")}</button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold text-white rounded-lg transition-colors cursor-pointer shadow-xs hover:opacity-95"
            style={{ background: "#253C7D" }}
          >{$ui("Close")}</button>
        </div>
      </div>
    </div>
  );
});
