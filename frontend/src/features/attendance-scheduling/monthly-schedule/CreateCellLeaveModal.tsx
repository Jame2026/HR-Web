import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, memo } from "react";
import { createPortal } from "react-dom";
import { api } from "@/shared/lib/apiClient";
import { createLeaveRequest, useAnnualLeavePreview } from "@/features/leave-holidays";
import { toast } from "@/components/Toast";
import { uploadFileToS3 } from "@/lib/s3-storage";
import type { ContextMenuTarget } from "./ScheduleMatrixContextMenu";
import { CellLeaveEmployeeCard, type FullEmployee } from "./CellLeaveEmployeeCard";
import { CellLeaveFields } from "./CellLeaveFields";

interface CreateCellLeaveModalProps {
  target: ContextMenuTarget | null;
  formMode: "self" | "for_employee";
  onClose: () => void;
  onSaved?: () => void;
}

const formatDateInput = (d: string) => (!d ? new Date().toISOString().split("T")[0] : d.includes("/") ? `${d.split("/")[2]}-${d.split("/")[1]?.padStart(2, "0")}-${d.split("/")[0]?.padStart(2, "0")}` : d);
const formatDMY = (ymd: string) => (!ymd ? "—" : `${ymd.split("-")[2]?.padStart(2, "0")}/${ymd.split("-")[1]?.padStart(2, "0")}/${ymd.split("-")[0]}`);

export const CreateCellLeaveModal = memo(function CreateCellLeaveModal({
  target,
  onClose,
  onSaved,
}: CreateCellLeaveModalProps) {
  const $ui = useAppUiText();
  const [employees, setEmployees] = useState<FullEmployee[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState<string>(target?.empId || "");
  const [supervisorsMap, setSupervisorsMap] = useState<Record<string, string>>({});
  const [leaveType, setLeaveType] = useState("annual");
  const [fromDate, setFromDate] = useState(() => formatDateInput(target?.dateString || ""));
  const [toDate, setToDate] = useState(() => formatDateInput(target?.dateString || ""));
  const [reason, setReason] = useState("");
  const [remark, setRemark] = useState("");
  const [showDeductionPeriod, setShowDeductionPeriod] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (target) {
      setSelectedEmpId(target.empId);
      const f = formatDateInput(target.dateString);
      setFromDate(f); setToDate(f);
    }
  }, [target]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // Leave-scoped employee list; salary fields are not exposed here (they need payroll access).
        const { employees: data } = await api.get<{ employees: FullEmployee[] }>("/leaves/team");
        if (data && active) {
          setEmployees(data as any[]);
          const sm: Record<string, string> = {};
          data.forEach((e: any) => {
            sm[e.id] = (e.display_name?.trim() || e.full_name?.trim() || `${e.last_name || ""} ${e.first_name || ""}`).trim();
          });
          setSupervisorsMap(sm);
        }
      } catch (err) {
        console.warn("Error loading employees for leave modal:", err);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const selectedEmployee = useMemo(() => employees.find((e) => e.id === selectedEmpId) || null, [employees, selectedEmpId]);
  const supervisorName = useMemo(() => (!selectedEmployee?.reports_to ? "Taing Mey" : supervisorsMap[selectedEmployee.reports_to] || "Taing Mey"), [selectedEmployee, supervisorsMap]);
  const empCode = selectedEmployee?.employee_code || selectedEmployee?.biometric_user_id || (target?.employeeCode ? target.employeeCode.replace(/\D/g, "") : "1038") || "1038";
  const siteName = selectedEmployee?.site || selectedEmployee?.work_locations?.name || selectedEmployee?.branches?.name || "OPS sulotion";
  const joinDateDisplay = selectedEmployee?.join_date ? formatDMY(selectedEmployee.join_date) : "06/04/2020";

  const preview = useAnnualLeavePreview(target ? selectedEmpId : "", { employee_id: selectedEmpId, leave_type: leaveType, start_date: fromDate, end_date: toDate, reason: "", remark: "" });
  const totalDays = preview.days;

  if (!target || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || !selectedEmpId) {
      toast(appUiText("Validation"), appUiText("Please select employee and provide a reason"), "error");
      return;
    }
    if (toDate < fromDate) {
      toast(appUiText("Validation"), appUiText("End date cannot be earlier than start date"), "error");
      return;
    }
    if (preview.error) {
      toast(appUiText("Validation"), preview.error, "error");
      return;
    }
    setSubmitting(true);
    try {
      let uploadedUrl: string | null = null;
      if (attachmentFile) {
        try {
          const s3Item = await uploadFileToS3(attachmentFile, { purpose: "leave", ownerId: selectedEmpId });
          uploadedUrl = s3Item.url;
        } catch (uploadErr) {
          console.warn("Failed to upload leave attachment to AWS S3:", uploadErr);
        }
      }

      let fullReason = reason.trim();
      if (remark.trim()) fullReason += `\n[Remark: ${remark.trim()}]`;
      if (uploadedUrl) fullReason += `\n[Attachment: ${uploadedUrl}]`;
      else if (attachmentFile) fullReason += `\n[Attachment: ${attachmentFile.name}]`;

      const saved = await createLeaveRequest({
        employee_id: selectedEmpId,
        leave_type: leaveType,
        start_date: fromDate,
        end_date: toDate,
        days: totalDays || 1,
        status: "pending",
        reason: fullReason,
      });

      toast(appUiText("Success"), appUiText("Leave request created successfully ({{value0}} {{value1}})", { value0: (saved.days), value1: (Number(saved.days) === 1 ? "day" : "days") }), "success");
      onSaved?.(); onClose();
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to create leave request"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-border w-full max-w-3xl my-6 animate-in zoom-in-95 duration-150 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between shrink-0 bg-white">
          <h2 className="text-base font-semibold text-foreground">{$ui("Create Leave")}</h2>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer">
            <i className="ri-close-line text-xl" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-6 overflow-y-auto text-xs flex-1">
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("EMPLOYEE INFO")}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("Employee Name")}<span className="text-rose-500">*</span>
              </label>
              <div className="sm:col-span-9 relative">
                <select
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="w-full px-3.5 py-2 pr-10 bg-white border border-input rounded-md text-xs font-medium text-foreground focus:outline-none focus:border-[#0284c7] cursor-pointer appearance-none"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.display_name?.trim() || emp.full_name?.trim() || $ui("{{value0}} {{value1}}", { value0: (emp.last_name), value1: (emp.first_name) })}
                    </option>
                  ))}
                </select>
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none text-muted-foreground">
                  <i className="ri-close-line text-sm" /><i className="ri-arrow-down-s-fill text-xs" />
                </div>
              </div>
            </div>

            <CellLeaveEmployeeCard
              employee={selectedEmployee}
              fallbackName={target.empName}
              empCode={empCode}
              supervisorName={supervisorName}
              siteName={siteName}
              joinDateDisplay={joinDateDisplay}
            />
          </div>

          <CellLeaveFields
            leaveType={leaveType}
            setLeaveType={setLeaveType}
            fromDate={fromDate}
            setFromDate={setFromDate}
            toDate={toDate}
            setToDate={setToDate}
            reason={reason}
            setReason={setReason}
            remark={remark}
            setRemark={setRemark}
            showDeductionPeriod={showDeductionPeriod}
            setShowDeductionPeriod={setShowDeductionPeriod}
            totalDays={totalDays}
            attachmentFile={attachmentFile}
            setAttachmentFile={setAttachmentFile}
          />

          <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-white border border-input hover:bg-accent text-foreground rounded-md text-xs font-semibold cursor-pointer">{$ui("Cancel")}</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5">
              {submitting && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              <span>{$ui("Create Leave")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
});
