import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, memo, type SubmitEvent } from "react";
import { createPortal } from "react-dom";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { useAuth } from "@/features/auth";
import { CellLeaveEmployeeCard, type ContextMenuTarget, type FullEmployee } from "@/features/attendance-scheduling";
import { CreateMissionAttachmentSection } from "../create-mission/CreateMissionAttachmentSection";
import { LeaveEmployeeDetailsCard } from "@/features/leave-holidays";
import { MissionInfoFields } from "../create-mission/MissionInfoFields";
import { MissionOtherEmployeesTable } from "../create-mission/MissionOtherEmployeesTable";
import { submitMissionTask } from "../../services/submitMission";
import { ApprovalPreview } from "@/features/system-admin-audit/approval-flows/ApprovalPreview";
import { NoApprovalFlowNotice } from "../create-mission/NoApprovalFlowNotice";

interface CreateMissionModalProps {
  target: ContextMenuTarget | null;
  formMode?: "self" | "for_employee" | "create";
  onClose: () => void;
  onSaved?: () => void;
}

function formatDateInput(date: string) {
  if (!date) return new Date().toISOString().split("T")[0];
  if (!date.includes("/")) return date;
  const [day, month, year] = date.split("/");
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function selectEmployeeId(employees: FullEmployee[], currentId: string, targetId?: string) {
  if (currentId && employees.some(employee => employee.id === currentId)) return currentId;
  if (targetId && employees.some(employee => employee.id === targetId)) return targetId;
  return employees[0]?.id ?? currentId;
}

const formatDMY = (ymd: string) => (!ymd ? "—" : `${ymd.split("-")[2]?.padStart(2, "0")}/${ymd.split("-")[1]?.padStart(2, "0")}/${ymd.split("-")[0]}`);

export const CreateMissionModal = memo(function CreateMissionModal({
  target,
  formMode = "create",
  onClose,
  onSaved,
}: CreateMissionModalProps) {
  const $ui = useAppUiText();
  const { user } = useAuth();
  const [employees, setEmployees] = useState<FullEmployee[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState<string>(target?.empId || "");
  const [supervisorsMap, setSupervisorsMap] = useState<Record<string, string>>({});
  const [missionType, setMissionType] = useState("Official Mission");
  const [missionFor, setMissionFor] = useState<"daily" | "hourly" | "half_day">("daily");
  const [subject, setSubject] = useState("");
  const [fromDate, setFromDate] = useState(() => formatDateInput(target?.dateString || ""));
  const [toDate, setToDate] = useState(() => formatDateInput(target?.dateString || ""));
  const [totalDays, setTotalDays] = useState(1);
  const [detail, setDetail] = useState("");
  const [remark, setRemark] = useState("");
  const [fromTime, setFromTime] = useState("08:00 AM");
  const [toTime, setToTime] = useState("05:00 PM");
  const [selectedOthers, setSelectedOthers] = useState<FullEmployee[]>([]);
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const modalTitle = useMemo(() => {
    if (formMode === "self") return "Mission Request";
    if (formMode === "for_employee") return "Mission Request For";
    return "Create Mission";
  }, [formMode]);

  useEffect(() => {
    if (target) {
      setSelectedEmpId(target.empId);
      const f = formatDateInput(target.dateString);
      setFromDate(f);
      setToDate(f);
    }
  }, [target]);

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await api.get<{ employees: FullEmployee[] }>("/attendance/employees-with-records");
      if (!active) return;
      const data = res?.employees ?? [];
      const names: Record<string, string> = {};
      for (const e of data) {
        const name = (e.display_name?.trim() || e.full_name?.trim() || `${e.last_name || ""} ${e.first_name || ""}`).trim();
        if (e.id) names[e.id] = name;
        if (e.employee_code) names[e.employee_code] = name;
      }
      setEmployees(data);
      setSupervisorsMap(names);
      setSelectedEmpId(prev => selectEmployeeId(data, prev, target?.empId));
    }
    load().catch(err => {
      if (!active) return;
      setEmployees([]);
      setSupervisorsMap({});
      console.warn("Error loading employees for mission modal:", err);
    });
    return () => { active = false; };
  }, [target?.empId]);

  const selectedEmployee = useMemo(() => employees.find((e) => e.id === selectedEmpId) || null, [employees, selectedEmpId]);

  const supervisorName = useMemo(() => {
    if (!selectedEmployee) return "—";
    const rep = (selectedEmployee as any).reports_to || (selectedEmployee as any).line_manager;
    if (!rep) return "—";
    return supervisorsMap[rep] || rep || "—";
  }, [selectedEmployee, supervisorsMap]);

  const headOfDepartmentName = useMemo(() => {
    if (!selectedEmployee) return "—";
    const rawHod = ((selectedEmployee as any).head_of_department || "").trim();
    if (rawHod && rawHod !== "—" && rawHod.toLowerCase() !== "none") return rawHod;
    const hodId = (selectedEmployee as any).head_of_department_id;
    if (hodId) return supervisorsMap[hodId] || hodId || "—";
    return "—";
  }, [selectedEmployee, supervisorsMap]);

  const empCode = selectedEmployee?.employee_code || selectedEmployee?.biometric_user_id || (target?.employeeCode ? target.employeeCode.replace(/\D/g, "") : "—") || "—";
  const siteName = selectedEmployee?.site || selectedEmployee?.work_locations?.name || selectedEmployee?.branches?.name || "—";
  const joinDateDisplay = selectedEmployee?.join_date ? formatDMY(selectedEmployee.join_date) : "—";

  if (!target || typeof document === "undefined") return null;

  const saveMission = async () => {
    setSubmitting(true);
    try {
      await submitMissionTask({
        userEmail: user?.email,
        selectedEmpId,
        primaryEmployee: selectedEmployee,
        selectedOthers,
        missionType,
        missionFor,
        subject,
        detail,
        remark,
        fromDate,
        toDate,
        totalDays,
        attachmentFiles,
        fromTime,
        toTime,
      });

      const empLabel = selectedEmployee?.display_name || selectedEmployee?.full_name || selectedEmployee?.first_name || target.empName;
      toast(appUiText("Success"), appUiText("Mission created successfully and added to Tasks for {{value0}}", { value0: (empLabel) }), "success");
      onSaved?.();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (!subject.trim() || !detail.trim() || !selectedEmpId) {
      toast(appUiText("Validation"), appUiText("Please provide Mission Subject and Mission Detail"), "error");
      return;
    }
    saveMission().catch(err => {
      toast(appUiText("Error"), err?.message || appUiText("Failed to create mission"), "error");
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-border max-w-4xl w-full my-auto overflow-hidden animate-in zoom-in-95 duration-100 flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-foreground">{$ui(modalTitle)}</h2>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent transition-colors cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 text-xs flex-1">
          {/* Section 1: EMPLOYEE INFO */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("EMPLOYEE INFO")}</h3>
            {formMode !== "self" && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <label className="sm:col-span-3 text-right font-medium text-foreground">{$ui("Employee Name")}{" "}<span className="text-rose-500">*</span></label>
              <div className="sm:col-span-9">
                <select value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)} required className="w-full px-3 py-2 bg-white border border-border rounded-md text-xs focus:outline-none focus:border-sky-500 cursor-pointer">
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.display_name?.trim() || e.full_name?.trim() || $ui("{{value0}} {{value1}}", { value0: (e.last_name), value1: (e.first_name) })} ({e.employee_code || e.biometric_user_id || $ui("No Code")})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
            {selectedEmployee ? (
              <LeaveEmployeeDetailsCard
                selectedEmployee={selectedEmployee as any}
                supervisorName={supervisorName}
                headOfDepartmentName={headOfDepartmentName}
              />
            ) : (
              <CellLeaveEmployeeCard employee={selectedEmployee} fallbackName={target.empName} empCode={empCode} supervisorName={supervisorName} siteName={siteName} joinDateDisplay={joinDateDisplay} />
            )}
          </div>

          {/* Section 2: MISSION INFO */}
          <MissionInfoFields missionType={missionType} setMissionType={setMissionType} missionFor={missionFor} setMissionFor={setMissionFor} subject={subject} setSubject={setSubject} fromDate={fromDate} setFromDate={setFromDate} toDate={toDate} setToDate={setToDate} totalDays={totalDays} setTotalDays={setTotalDays} fromTime={fromTime} setFromTime={setFromTime} toTime={toTime} setToTime={setToTime} detail={detail} setDetail={setDetail} remark={remark} setRemark={setRemark} />

          {/* Section 3: TABS (Employee on Mission / Approver Information) */}
          <div className="space-y-3 pt-4 border-t border-border">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("EMPLOYEE ON MISSION")}</h3>
            <MissionOtherEmployeesTable
              allEmployees={employees}
              mainEmployeeId={selectedEmpId}
              selectedOthers={selectedOthers}
              onAddEmployee={(e) => setSelectedOthers((prev) => [...prev, e])}
              onAddEmployees={(emps) => setSelectedOthers((prev) => [...prev, ...emps])}
              onRemoveEmployee={(id) => setSelectedOthers((prev) => prev.filter((o) => o.id !== id))}
            />
          </div>

          <div className="space-y-3 pt-4 border-t border-border">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("APPROVER INFORMATION")}</h3>
            <ApprovalPreview module="mission" employeeId={selectedEmpId || ""}>
              <NoApprovalFlowNotice hasEmployee={Boolean(selectedEmpId)} />
            </ApprovalPreview>
          </div>

          {/* Section 4: ATTACHMENT INFO */}
          <CreateMissionAttachmentSection files={attachmentFiles} onChange={setAttachmentFiles} />

          {/* Footer Action */}
          <div className="pt-4 border-t border-border flex items-center justify-between">
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 px-5 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50 transition-colors">
              <i className={submitting ? "ri-loader-4-line animate-spin text-sm" : "ri-save-line text-sm"} />
              <span>{submitting ? $ui("Saving...") : $ui("Save")}</span>
              <i className="ri-arrow-down-s-line text-xs ml-0.5" />
            </button>
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer">{$ui("Cancel")}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
});
