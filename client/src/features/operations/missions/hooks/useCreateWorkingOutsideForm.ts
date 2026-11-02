import { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { usePermissions } from "@/hooks/usePermissions";
import { toast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { notify } from "@/lib/notify";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { formatSubtasksToDescription, getAvatarColor } from "@/features/operations/tasks/taskUtils";
import type { LocationData } from "@/features/operations/tasks/components/modals/TaskOutsideWorkMissionForm";
import type { SubtaskItem, Task } from "@/features/operations/tasks/types";
import { resolveLeaveApproverRecipients } from "@/features/time-attendance/leave/services/leaveApproverNotificationHelper";
import { employeeName as nameOf, todayYmd as today, type MissionEmployee } from "../types/employee";

export type FullEmployee = MissionEmployee;

export function useCreateWorkingOutsideForm() {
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
    () =>
      employees.find((item) => item.id === assigneeId) ||
      (lockRequestAssignee && myEmployee ? (myEmployee as any) : null),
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
    const hod = (selectedEmployee as any).head_of_department_id || (selectedEmployee as any).head_of_department;
    if (!hod) return "—";
    return supervisorsMap[hod] || hod || "—";
  }, [selectedEmployee, supervisorsMap]);

  const loadEmployees = useCallback(async () => {
    if (loaded) return;
    if (employeeLoadPromiseRef.current) return employeeLoadPromiseRef.current;
    setLoading(true);
    const request = (async () => {
      try {
        const { data, error } = await supabase
          .from("employees")
          .select(
            "id, first_name, last_name, display_name, full_name, employee_code, biometric_user_id, role, position, division, bu_full_name, code_bu, department, avatar_url, join_date, start_date, reports_to, line_manager, head_of_department, head_of_department_id, branch_id, status, basic_salary, contract_rate, contract_rate_currency, contract_rate_frequency, tax_method, contract_type, employment_type, site, branches(name, location), work_locations:default_work_location_id(name)"
          )
          .is("deleted_at", null)
          .order("first_name");
        if (error) throw error;
        const list = (data || []) as FullEmployee[];
        setEmployees(list);
        setLoaded(true);

        const map: Record<string, string> = {};
        list.forEach((e) => {
          const name = nameOf(e);
          if (e.id) map[e.id] = name;
          if (e.employee_code) map[e.employee_code] = name;
        });
        setSupervisorsMap(map);

        if (lockRequestAssignee && myEmployee?.id) {
          setAssigneeId(myEmployee.id);
          const current = list.find((item) => item.id === myEmployee.id);
          if (current?.department) setDepartment(current.department);
        }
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
  }, [loaded, lockRequestAssignee, myEmployee?.id]);

  useEffect(() => {
    if (lockRequestAssignee && myEmployee?.id) {
      loadEmployees();
    }
  }, [lockRequestAssignee, myEmployee?.id, loadEmployees]);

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

  return {
    isRequest,
    lockRequestAssignee,
    employees,
    loading,
    title,
    setTitle,
    description,
    setDescription,
    priority,
    setPriority,
    assigneeId,
    department,
    setDepartment,
    startDate,
    setStartDate,
    dueDate,
    setDueDate,
    location,
    setLocation,
    attachment,
    setAttachment,
    subtasks,
    setSubtasks,
    newSubtask,
    setNewSubtask,
    showSubtask,
    setShowSubtask,
    saving,
    showSalary,
    setShowSalary,
    selectedEmployee,
    selectedName,
    avatarStyle,
    supervisorName,
    headOfDepartmentName,
    attachmentInput,
    loadEmployees,
    selectAssignee,
    addSubtask,
    submit,
    navigate,
  };
}
