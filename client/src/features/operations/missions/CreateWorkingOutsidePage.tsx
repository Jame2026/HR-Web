import { useEffect, useRef, useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { usePermissions } from "@/hooks/usePermissions";
import { toast } from "@/components/Toast";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { supabase } from "@/lib/supabase";
import { notify } from "@/lib/notify";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { formatSubtasksToDescription, initials, getAvatarColor } from "@/features/operations/tasks/taskUtils";
import { TaskOutsideWorkSection } from "@/features/operations/tasks/components/modals/TaskOutsideWorkSection";
import type { LocationData } from "@/features/operations/tasks/components/modals/TaskOutsideWorkMissionForm";
import type { SubtaskItem, Task } from "@/features/operations/tasks/types";
import { resolveLeaveApproverRecipients } from "@/features/time-attendance/leave/services/leaveApproverNotificationHelper";
import { LeaveEmployeeDetailsCard } from "@/features/time-attendance/leave/components/form/LeaveEmployeeDetailsCard";

export interface FullEmployee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  employee_code?: string | null;
  biometric_user_id?: string | null;
  role?: string | null;
  position?: string | null;
  department?: string | null;
  avatar_url?: string | null;
  join_date?: string | null;
  start_date?: string | null;
  reports_to?: string | null;
  line_manager?: string | null;
  branch_id?: string | null;
  status?: string | null;
  basic_salary?: number | string | null;
  contract_rate?: number | string | null;
  contract_rate_currency?: string | null;
  contract_rate_frequency?: string | null;
  tax_method?: string | null;
  contract_type?: string | null;
  employment_type?: string | null;
  site?: string | null;
  branches?: { name: string } | null;
  work_locations?: { name: string } | null;
  email?: string | null;
  phone?: string | null;
  head_of_department_id?: string | null;
}

const today = () => new Date().toISOString().slice(0, 10);
const nameOf = (e: { display_name?: string | null; full_name?: string | null; first_name?: string | null; last_name?: string | null }) =>
  e.display_name?.trim() || e.full_name?.trim() || `${e.last_name || ""} ${e.first_name || ""}`.trim();
const field =
  "w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:border-[#253C7D]";

function formatDateDMY(dateStr?: string | null): string {
  if (!dateStr) return "—";
  try {
    const clean = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
    const parts = clean.split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return dateStr || "—";
  }
}

export default function CreateWorkingOutsidePage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { employee: myEmployee } = useMyEmployee();
  const { isAdmin, isSuperAdmin } = usePermissions();
  const attachmentInput = useRef<HTMLInputElement>(null);
  const employeeLoadPromiseRef = useRef<Promise<void> | null>(null);
  const submitInProgressRef = useRef(false);

  const isRequest = pathname.endsWith("/request");
  const lockRequestAssignee = isRequest && !isAdmin && !isSuperAdmin;

  const [employees, setEmployees] = useState<FullEmployee[]>([]);
  const [supervisorsMap, setSupervisorsMap] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("high");
  const [assigneeId, setAssigneeId] = useState("");
  const [department, setDepartment] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [dueDate, setDueDate] = useState(today);
  const [location, setLocation] = useState<LocationData | null>(null);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [showSubtask, setShowSubtask] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showSalary, setShowSalary] = useState(false);

  const selectedEmployee = useMemo(
    () => employees.find((item) => item.id === assigneeId) || (lockRequestAssignee && myEmployee ? (myEmployee as any) : null),
    [employees, assigneeId, lockRequestAssignee, myEmployee]
  );
  const selectedName = selectedEmployee ? nameOf(selectedEmployee) : "Select Assignee";
  const avatarStyle = getAvatarColor(selectedName);

  const supervisorName = useMemo(() => {
    if (!selectedEmployee) return "—";
    const rep = selectedEmployee.reports_to || selectedEmployee.line_manager;
    if (!rep) return "—";
    return supervisorsMap[rep] || rep || "—";
  }, [selectedEmployee, supervisorsMap]);

  const headOfDepartmentName = useMemo(() => {
    if (!selectedEmployee) return "—";
    const rawHod = ((selectedEmployee as any).head_of_department || "").trim();
    if (rawHod && rawHod !== "—" && rawHod.toLowerCase() !== "none") {
      return rawHod;
    }
    const hodId = (selectedEmployee as any).head_of_department_id;
    if (hodId) {
      return supervisorsMap[hodId] || hodId || "—";
    }
    return "—";
  }, [selectedEmployee, supervisorsMap]);

  const empCode = selectedEmployee?.employee_code || selectedEmployee?.biometric_user_id || "—";
  const designation = selectedEmployee?.position || selectedEmployee?.role || "Staff";
  const empType = (selectedEmployee?.employment_type || "FULL TIME").toUpperCase();
  const contractType = (selectedEmployee?.contract_type || "FDC").toUpperCase();
  const siteName =
    selectedEmployee?.site ||
    selectedEmployee?.work_locations?.name ||
    selectedEmployee?.branches?.name ||
    "—";

  const rawSalary = selectedEmployee?.basic_salary ?? selectedEmployee?.contract_rate ?? null;
  const currency = selectedEmployee?.contract_rate_currency || "USD";
  const numSalary = rawSalary !== null && rawSalary !== undefined && rawSalary !== "" ? Number(rawSalary) : null;
  const formattedSalary = numSalary !== null && !Number.isNaN(numSalary) ? `${currency} ${numSalary.toFixed(2)}` : `${currency} —`;
  const frequency = selectedEmployee?.contract_rate_frequency || "Monthly";
  const taxMethod = selectedEmployee?.tax_method || "Resident";
  const joinDateDisplay = formatDateDMY(selectedEmployee?.join_date || selectedEmployee?.start_date);

  useEffect(() => {
    if (!lockRequestAssignee || !myEmployee?.id) return;
    const employee = myEmployee as FullEmployee;
    setEmployees((items) => (items.some((item) => item.id === employee.id) ? items : [employee, ...items]));
    setAssigneeId(employee.id);
    setDepartment(employee.department || "");
  }, [lockRequestAssignee, myEmployee]);

  const loadEmployees = () => {
    if (loaded) return Promise.resolve();
    if (employeeLoadPromiseRef.current) return employeeLoadPromiseRef.current;

    const request = (async () => {
      setLoading(true);
      try {
      const { data, error } = await supabase
        .from("employees")
        .select(
          "id, first_name, last_name, display_name, full_name, employee_code, biometric_user_id, role, position, department, avatar_url, join_date, start_date, reports_to, line_manager, branch_id, status, basic_salary, contract_rate, contract_rate_currency, contract_rate_frequency, tax_method, contract_type, employment_type, site, branches(name), work_locations:default_work_location_id(name), email, phone, head_of_department_id"
        )
        .is("deleted_at", null)
        .order("first_name");
      if (error) throw error;
      const list = (data || []) as unknown as FullEmployee[];
      setEmployees(list);

      const sm: Record<string, string> = {};
      list.forEach((e) => {
        sm[e.id] = nameOf(e);
      });
      setSupervisorsMap(sm);

      setLoaded(true);
      } catch (err) {
        console.error(err);
        toast("Error", "Unable to load employees.", "error");
      } finally {
        setLoading(false);
        employeeLoadPromiseRef.current = null;
      }
    })();
    employeeLoadPromiseRef.current = request;
    return request;
  };

  const selectAssignee = (id: string) => {
    setAssigneeId(id);
    const emp = employees.find((employee) => employee.id === id);
    if (emp?.department) {
      setDepartment(emp.department);
    }
  };

  const addSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks((items) => [...items, { id: `subtask-${Date.now()}`, title: newSubtask.trim(), completed: false }]);
    setNewSubtask("");
    setShowSubtask(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitInProgressRef.current) return;
    if (!title.trim() || !assigneeId || !department.trim()) {
      toast("Validation", "Task title, assignee, and department are required.", "error");
      return;
    }
    submitInProgressRef.current = true;
    setSaving(true);
    try {
      let attachmentUrl: string | null = null;
      if (attachment) attachmentUrl = (await uploadFileToS3(attachment, "tasks/attachments")).url;
      let taskDescription = formatSubtasksToDescription(description, subtasks, "Outside Work / Mission", startDate);
      if (isRequest) taskDescription = `[Outside Work Request — Pending Supervisor & Head of Department Approval]\n\n${taskDescription}`;
      if (attachmentUrl) taskDescription += `\n\nAttachment: ${attachmentUrl}`;
      // useMyEmployee already resolves the signed-in employee; avoid a second lookup.
      const assignedBy = myEmployee?.id || assigneeId;
      const { data: createdTask, error } = await supabase
        .from("working_outside")
        .insert({
          title: title.trim(),
          description: taskDescription || null,
          employee_id: assigneeId,
          assigned_by: assignedBy,
          branch_id: ((lockRequestAssignee ? myEmployee : selectedEmployee) as any)?.branch_id || null,
          work_type: "Outside Work",
          work_date: startDate || today(),
          status: isRequest ? "blocked" : "in_progress",
          work_status: null,
          work_address: location?.address || null,
          work_lat: location?.lat || null,
          work_lng: location?.lng || null,
          work_accuracy_m: location?.accuracy || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      const requester = lockRequestAssignee ? myEmployee : selectedEmployee;
      if (isRequest && requester && createdTask?.id) {
        const approvers = await resolveLeaveApproverRecipients(requester as any);
        const requesterName = nameOf(requester as FullEmployee);
        const recipients = [...new Set([...(approvers.supervisorUserIds || []), ...(approvers.hodUserIds || [])])];
        await Promise.all(
          recipients.map((recipientUserId) =>
            notify({
              recipientUserId,
              source: "working-outside",
              type: "warning",
              title: "Working Outside Request — Approval Required",
              message: `${requesterName} submitted "${title.trim()}" for working outside on ${startDate}. Please review the request.`,
              entityId: createdTask.id,
              skipTelegram: true,
            })
          )
        );
      }
      toast("Success", isRequest ? "Working outside request submitted for approval." : "Working outside task created successfully.", "success");
      navigate("/working-outside");
    } catch (error: any) {
      console.error(error);
      toast("Error", error?.message || "Unable to create the working outside task.", "error");
    } finally {
      submitInProgressRef.current = false;
      setSaving(false);
    }
  };

  const row = "grid grid-cols-1 sm:grid-cols-12 gap-3 items-center";
  const label = "sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs";
  const control = "sm:col-span-10";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-6">
      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-xl font-normal text-slate-800 dark:text-slate-100 tracking-tight">
          {isRequest ? "Working Outside Request" : "Create Working Outside"}
        </h1>
        <button
          type="button"
          onClick={() => navigate("/working-outside")}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium rounded border border-slate-300/80 cursor-pointer"
        >
          <i className="ri-arrow-left-line text-sm" /> Back
        </button>
      </div>

      <form onSubmit={submit} className="space-y-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 sm:p-8 shadow-xs">
        {/* TASK INFO */}
        <section className="space-y-4">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">TASK INFO</h2>
          <div className={row}>
            <label className={label}>
              Task Title <span className="text-rose-500">*</span>
            </label>
            <div className={control}>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Prepare monthly HR report"
                className={field}
              />
            </div>
          </div>
          <div className={`${row} items-start`}>
            <label className={`${label} pt-2`}>Description</label>
            <div className={control}>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Collect department attendance and leave summaries for monthly report."
                className={`${field} resize-none`}
              />
            </div>
          </div>
          <div className={row}>
            <label className={label}>Task Type</label>
            <div className={control}>
              <select disabled value="Outside Work / Mission" className={field}>
                <option>Outside Work / Mission</option>
              </select>
            </div>
          </div>
          <div className={row}>
            <label className={label}>Priority</label>
            <div className={control}>
              <select value={priority} onChange={(e) => setPriority(e.target.value as Task["priority"])} className={field}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
        </section>

        {/* ASSIGNMENT INFO */}
        <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">ASSIGNMENT INFO</h2>

          <div className={row}>
            <label className={label}>
              Assignee <span className="text-rose-500">*</span>
            </label>
            <div className={`${control} relative`}>
              <select
                required
                disabled={lockRequestAssignee}
                value={assigneeId}
                onFocus={() => void loadEmployees()}
                onChange={(e) => selectAssignee(e.target.value)}
                className={`${field} pl-10 disabled:cursor-not-allowed`}
              >
                <option value="" disabled>
                  {loading ? "Loading employees..." : "Select Assignee..."}
                </option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {nameOf(employee)} ({employee.department || "General"})
                  </option>
                ))}
              </select>
              <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                {selectedEmployee?.avatar_url ? (
                  <img src={selectedEmployee.avatar_url} alt="" className="w-5 h-5 rounded-full object-cover" />
                ) : (
                  <div className={`w-5 h-5 rounded-full ${avatarStyle.bg} ${avatarStyle.text} text-[9px] font-bold flex items-center justify-center`}>
                    {initials(selectedName) || "U"}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Employee Card Preview matching LeaveEmployeeDetailsCard */}
          {selectedEmployee && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="hidden sm:block sm:col-span-2" />
              <div className="sm:col-span-10">
                <LeaveEmployeeDetailsCard
                  selectedEmployee={selectedEmployee as any}
                  supervisorName={supervisorName}
                  headOfDepartmentName={headOfDepartmentName}
                />
              </div>
            </div>
          )}

          <div className={row}>
            <label className={label}>
              Department <span className="text-rose-500">*</span>
            </label>
            <div className={control}>
              <input
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. HR Department"
                className={field}
              />
            </div>
          </div>
          <div className={row}>
            <label className={label}>Start Date</label>
            <div className={control}>
              <DatePickerDMY value={startDate} onChange={setStartDate} placeholder="DD/MM/YYYY" className={`${field} pr-9`} />
            </div>
          </div>
          <div className={row}>
            <label className={label}>Due Date</label>
            <div className={control}>
              <DatePickerDMY value={dueDate} onChange={setDueDate} placeholder="DD/MM/YYYY" className={`${field} pr-9`} />
            </div>
          </div>
        </section>

        {/* OUTSIDE WORK DETAILS */}
        <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">OUTSIDE WORK DETAILS</h2>
          <div className="sm:ml-[16.666667%] sm:w-[83.333333%]">
            <TaskOutsideWorkSection isOutsideWork location={location} setLocation={setLocation} />
          </div>
        </section>

        {/* ATTACHMENTS & SUBTASKS */}
        <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">ATTACHMENTS &amp; SUBTASKS</h2>
          <div className="sm:ml-[16.666667%] sm:w-[83.333333%] space-y-5">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-2">Attachments</label>
              <input
                ref={attachmentInput}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                onChange={(e) => setAttachment(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => attachmentInput.current?.click()}
                className="w-full border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center hover:border-slate-300 bg-slate-50/40 cursor-pointer"
              >
                <i className="ri-attachment-line text-2xl text-slate-400 mb-1" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {attachment ? attachment.name : "Click to upload files"}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">PDF, DOC, DOCX, XLS, XLSX, JPG, PNG (Max 10MB)</p>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Subtasks ({subtasks.length})
                </label>
                <button
                  type="button"
                  onClick={() => setShowSubtask((show) => !show)}
                  className="text-xs font-bold text-[#253C7D] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <i className="ri-add-line" /> Add subtask
                </button>
              </div>

              {subtasks.map((subtask) => (
                <div
                  key={subtask.id}
                  className="flex items-center justify-between p-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 mb-1.5"
                >
                  <span>{subtask.title}</span>
                  <button
                    type="button"
                    onClick={() => setSubtasks((items) => items.filter((item) => item.id !== subtask.id))}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <i className="ri-close-line" />
                  </button>
                </div>
              ))}

              {showSubtask && (
                <div className="flex gap-2 mt-2">
                  <input
                    autoFocus
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSubtask();
                      }
                    }}
                    placeholder="Enter subtask title..."
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addSubtask}
                    className="px-3 py-2 bg-[#253C7D] text-white rounded-md text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate("/working-outside")}
            className="px-5 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !title.trim() || !assigneeId}
            className="inline-flex items-center gap-2 px-6 py-2 bg-[#253C7D] hover:bg-[#1E3064] text-white rounded-md text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            {saving && <i className="ri-loader-4-line animate-spin" />}
            {saving ? "Saving..." : isRequest ? "Submit Request" : "Create Task"}
          </button>
        </div>
      </form>
    </div>
  );
}
