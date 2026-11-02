import { useState, useEffect, useMemo, memo } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { useAuth } from "@/context/AuthContext";
import type { ContextMenuTarget } from "./ScheduleMatrixContextMenu";
import { CellLeaveEmployeeCard, type FullEmployee } from "./CellLeaveEmployeeCard";
import { LeaveEmployeeDetailsCard } from "@/features/time-attendance/leave/components/form/LeaveEmployeeDetailsCard";
import { CellLeaveAttachment } from "./CellLeaveAttachment";
import { MissionInfoFields } from "./MissionInfoFields";
import { MissionOtherEmployeesTable } from "./MissionOtherEmployeesTable";
import { submitMissionTask } from "./missionTaskSubmit";

interface CreateMissionModalProps {
  target: ContextMenuTarget | null;
  formMode?: "self" | "for_employee" | "create";
  onClose: () => void;
  onSaved?: () => void;
}

const formatDateInput = (d: string) => (!d ? new Date().toISOString().split("T")[0] : d.includes("/") ? `${d.split("/")[2]}-${d.split("/")[1]?.padStart(2, "0")}-${d.split("/")[0]?.padStart(2, "0")}` : d);
function getApproverInitials(name?: string) {
  if (!name || name === "—") return "AP";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name[0] || "A").toUpperCase();
}

const formatDMY = (ymd: string) => (!ymd ? "—" : `${ymd.split("-")[2]?.padStart(2, "0")}/${ymd.split("-")[1]?.padStart(2, "0")}/${ymd.split("-")[0]}`);

export const CreateMissionModal = memo(function CreateMissionModal({
  target,
  formMode = "create",
  onClose,
  onSaved,
}: CreateMissionModalProps) {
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
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [section3Tab, setSection3Tab] = useState<"employee_on_mission" | "approver_info">("employee_on_mission");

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
      try {
        const res = await api.get<any>("/attendance/employees-with-records").catch(() => null);
        const data = res?.employees || [];
        if (data && active) {
          setEmployees(data as any[]);
          const sm: Record<string, string> = {};
          data.forEach((e: any) => {
            const name = (e.display_name?.trim() || e.full_name?.trim() || `${e.last_name || ""} ${e.first_name || ""}`).trim();
            if (e.id) sm[e.id] = name;
            if (e.employee_code) sm[e.employee_code] = name;
          });
          setSupervisorsMap(sm);
          if (data.length > 0) {
            setSelectedEmpId((prev) => (prev && data.some((e: any) => e.id === prev) ? prev : target?.empId && data.some((e: any) => e.id === target.empId) ? target.empId : data[0].id));
          }
        }
      } catch (err) {
        console.warn("Error loading employees for mission modal:", err);
      }
    }
    load();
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

  const [extraApproverPhotos, setExtraApproverPhotos] = useState<Record<string, { avatarUrl?: string; position?: string }>>({});

  const supervisorEmp = useMemo(() => {
    if (!selectedEmployee) return null;
    const rep = (selectedEmployee as any).reports_to || (selectedEmployee as any).line_manager;
    if (!rep) return null;
    const repStr = String(rep).toLowerCase().trim();
    return employees.find((e: any) =>
      e.id === rep ||
      e.employee_code === rep ||
      e.biometric_user_id === rep ||
      (e.display_name && e.display_name.toLowerCase().trim() === repStr) ||
      (e.full_name && e.full_name.toLowerCase().trim() === repStr) ||
      (`${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase() === repStr) ||
      (`${e.first_name || ""} ${e.last_name || ""}`.trim().toLowerCase() === repStr)
    ) || null;
  }, [selectedEmployee, employees]);

  const hodEmp = useMemo(() => {
    if (!selectedEmployee) return null;
    const hod = (selectedEmployee as any).head_of_department_id || (selectedEmployee as any).head_of_department;
    if (!hod) return null;
    const hodStr = String(hod).toLowerCase().trim();
    return employees.find((e: any) =>
      e.id === hod ||
      e.employee_code === hod ||
      (e.display_name && e.display_name.toLowerCase().trim() === hodStr) ||
      (e.full_name && e.full_name.toLowerCase().trim() === hodStr) ||
      (`${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase() === hodStr) ||
      (`${e.first_name || ""} ${e.last_name || ""}`.trim().toLowerCase() === hodStr)
    ) || null;
  }, [selectedEmployee, employees]);

  useEffect(() => {
    if (!selectedEmployee) return;
    const rep = (selectedEmployee as any).reports_to;
    const name = supervisorName;
    const lookupKey = rep || name;
    if (!lookupKey || lookupKey === "—" || lookupKey === "Unknown") return;

    if (supervisorEmp?.avatar_url || extraApproverPhotos[lookupKey]) return;

    let active = true;
    const fetchPromise = rep && rep.length > 20
      ? api.get<any>(`/employees/${encodeURIComponent(rep)}`)
      : api.get<any[]>(`/employees/directory?search=${encodeURIComponent(name || rep)}`).then((res) => Array.isArray(res) && res.length > 0 ? res[0] : null);

    fetchPromise
      .then((data) => {
        if (active && data) {
          setExtraApproverPhotos((prev) => ({
            ...prev,
            [lookupKey]: {
              avatarUrl: data.avatar_url || undefined,
              position: data.position || data.role || undefined,
            },
          }));
        }
      })
      .catch(() => {
        /* ignore */
      });

    return () => { active = false; };
  }, [selectedEmployee, supervisorName, supervisorEmp, extraApproverPhotos]);

  const supervisorAvatarUrl = supervisorEmp?.avatar_url || extraApproverPhotos[(selectedEmployee as any)?.reports_to || supervisorName]?.avatarUrl;
  const supervisorPosition = supervisorEmp?.position || supervisorEmp?.role || extraApproverPhotos[(selectedEmployee as any)?.reports_to || supervisorName]?.position;

  const hodAvatarUrl = hodEmp?.avatar_url || extraApproverPhotos[(selectedEmployee as any)?.head_of_department_id || headOfDepartmentName]?.avatarUrl;
  const hodPosition = hodEmp?.position || hodEmp?.role || extraApproverPhotos[(selectedEmployee as any)?.head_of_department_id || headOfDepartmentName]?.position;

  const displayedSupervisorName = supervisorName !== "Unknown" && supervisorName !== "—" ? supervisorName : "Direct Line Manager / Supervisor";
  const isSpecificHod = Boolean(headOfDepartmentName && headOfDepartmentName !== "—" && headOfDepartmentName.toLowerCase() !== "none");
  const displayedHodName = isSpecificHod ? headOfDepartmentName : "Human Resources / Business Unit Head";
  const empCode = selectedEmployee?.employee_code || selectedEmployee?.biometric_user_id || (target?.employeeCode ? target.employeeCode.replace(/\D/g, "") : "—") || "—";
  const siteName = selectedEmployee?.site || selectedEmployee?.work_locations?.name || selectedEmployee?.branches?.name || "—";
  const joinDateDisplay = selectedEmployee?.join_date ? formatDMY(selectedEmployee.join_date) : "—";

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !detail.trim() || !selectedEmpId) {
      toast("Validation", "Please provide Mission Subject and Mission Detail", "error");
      return;
    }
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
        attachmentFile,
        fromTime,
        toTime,
      });

      const empLabel = selectedEmployee?.display_name || selectedEmployee?.full_name || selectedEmployee?.first_name || target.empName;
      toast("Success", `Mission created successfully and added to Tasks for ${empLabel}`, "success");
      onSaved?.();
      onClose();
    } catch (err: any) {
      toast("Error", err.message || "Failed to create mission", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-gray-100 dark:border-slate-800 max-w-4xl w-full my-auto overflow-hidden animate-in zoom-in-95 duration-100 flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-gray-800 dark:text-slate-100">{modalTitle}</h2>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 text-xs flex-1">
          {/* Section 1: EMPLOYEE INFO */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">EMPLOYEE INFO</h3>
            {formMode !== "self" && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <label className="sm:col-span-3 text-right font-medium text-gray-700 dark:text-slate-300">Employee Name <span className="text-rose-500">*</span></label>
              <div className="sm:col-span-9">
                <select value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)} required className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-md text-xs focus:outline-none focus:border-sky-500 cursor-pointer">
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.display_name?.trim() || e.full_name?.trim() || `${e.last_name} ${e.first_name}`} ({e.employee_code || e.biometric_user_id || "No Code"})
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
          <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-slate-800">
            <div className="flex items-center gap-8 border-b border-gray-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSection3Tab("employee_on_mission")}
                className={`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  section3Tab === "employee_on_mission"
                    ? "border-[#0284c7] text-[#0284c7] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Employee on Mission
              </button>
              <button
                type="button"
                onClick={() => setSection3Tab("approver_info")}
                className={`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  section3Tab === "approver_info"
                    ? "border-[#0284c7] text-[#0284c7] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Approver Information
              </button>
            </div>

            {section3Tab === "employee_on_mission" ? (
              <MissionOtherEmployeesTable
                allEmployees={employees}
                mainEmployeeId={selectedEmpId}
                selectedOthers={selectedOthers}
                onAddEmployee={(e) => setSelectedOthers((prev) => [...prev, e])}
                onRemoveEmployee={(id) => setSelectedOthers((prev) => prev.filter((o) => o.id !== id))}
              />
            ) : (
              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
                  APPROVER INFORMATION
                </h3>
                <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-2.5 px-3 w-12 text-center">No.</th>
                        <th className="py-2.5 px-3 w-36">Approval condition</th>
                        <th className="py-2.5 px-3 w-40">Flow title</th>
                        <th className="py-2.5 px-3 w-36">Flow Type</th>
                        <th className="py-2.5 px-3">Approver</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">1</td>
                        <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-200">AND</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                            Supervisor
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {supervisorAvatarUrl ? (
                              <img
                                src={supervisorAvatarUrl}
                                alt={displayedSupervisorName}
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                                {getApproverInitials(displayedSupervisorName)}
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                                {displayedSupervisorName}
                              </span>
                              {supervisorPosition && (
                                <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                  {supervisorPosition}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                      <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">2</td>
                        <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-200">AND</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                            HR Admin
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {hodAvatarUrl ? (
                              <img
                                src={hodAvatarUrl}
                                alt={displayedHodName}
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                              />
                            ) : isSpecificHod ? (
                              <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                                {getApproverInitials(displayedHodName)}
                              </div>
                            ) : (
                              <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                                <i className="ri-user-star-line text-sm" />
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                                {displayedHodName}
                              </span>
                              {hodPosition && (
                                <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                  {hodPosition}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Section 4: ATTACHMENT INFO */}
          <CellLeaveAttachment attachmentFile={attachmentFile} setAttachmentFile={setAttachmentFile} />

          {/* Footer Action */}
          <div className="pt-4 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between">
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 px-5 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50 transition-colors">
              <i className={submitting ? "ri-loader-4-line animate-spin text-sm" : "ri-save-line text-sm"} />
              <span>{submitting ? "Saving..." : "Save"}</span>
              <i className="ri-arrow-down-s-line text-xs ml-0.5" />
            </button>
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-700 dark:text-slate-400 cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
