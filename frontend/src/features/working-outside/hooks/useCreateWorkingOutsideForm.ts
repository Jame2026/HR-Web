import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { usePermissions } from "@/features/auth";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import { notify } from "@/lib/notify";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { formatSubtasksToDescription, getAvatarColor } from "@/features/working-outside/shared/taskUtils";
import type { LocationData } from "@/features/working-outside/shared/components/modals/TaskOutsideWorkMissionForm";
import type { SubtaskItem, Task } from "@/features/missions";
import { resolveAuthUserIds } from "@/features/leave-holidays";
import { employeeName as nameOf, todayYmd as today, type MissionEmployee } from "@/features/missions";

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
        const data = await api.get<FullEmployee[]>("/missions/creation-context?outsideWork=true");
        const list = Array.isArray(data) ? data : [];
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
          if (current?.department || myEmployee.department) setDepartment(current?.department || myEmployee.department || "");
        }
      } catch (err) {
        console.error(err);
        toast(appUiText("Error"), appUiText("Unable to load employees."), "error");
      } finally {
        setLoading(false);
        employeeLoadPromiseRef.current = null;
      }
    })();
    employeeLoadPromiseRef.current = request;
    return request;
  }, [loaded, lockRequestAssignee, myEmployee?.id, myEmployee?.department]);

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
    const requiresAssignee = !isRequest || !lockRequestAssignee;
    if (!title.trim() || (requiresAssignee && !assigneeId)) {
      toast(appUiText("Validation"), requiresAssignee ? appUiText("Task title and assignee are required.") : appUiText("Request title is required."), "error");
      return;
    }
    submitInProgressRef.current = true;
    setSaving(true);
    try {
      let attachmentUrl: string | null = null;
      if (attachment) attachmentUrl = (await uploadFileToS3(attachment, { purpose: "working-outside", ownerId: assigneeId || undefined })).url;
      let taskDescription = formatSubtasksToDescription(description, subtasks, "Outside Work / Mission", startDate);
      if (isRequest) taskDescription = `[Outside Work Request — Pending Supervisor & Head of Department Approval]\n\n${taskDescription}`;
      if (attachmentUrl) taskDescription += `\n\nAttachment: ${attachmentUrl}`;

      const requestEmployeeId = assigneeId || (lockRequestAssignee ? myEmployee?.id : undefined);
      const createdTask = await api.post<{ id: string }>("/working-outside", {
        ...(requestEmployeeId ? { employeeId: requestEmployeeId } : {}),
        title: title.trim(),
        description: taskDescription || null,
        workDate: startDate || today(),
        address: location?.address || null,
        latitude: location?.lat ?? null,
        longitude: location?.lng ?? null,
        accuracyM: location?.accuracy ?? null,
        requestApproval: isRequest,
      });

      const requester = selectedEmployee || myEmployee;
      if (isRequest && requester && createdTask?.id) {
        try {
          const supervisor = (requester as any).reports_to
            ? { employeeId: (requester as any).reports_to }
            : (requester as any).line_manager
              ? { name: (requester as any).line_manager }
              : null;
          const headOfDepartment = (requester as any).head_of_department_id
            ? { employeeId: (requester as any).head_of_department_id }
            : (requester as any).head_of_department
              ? { name: (requester as any).head_of_department }
              : null;
          const approverIds = await Promise.all([
            supervisor ? resolveAuthUserIds(supervisor) : Promise.resolve([]),
            headOfDepartment ? resolveAuthUserIds(headOfDepartment) : Promise.resolve([]),
          ]);
          const requesterName = nameOf(requester as FullEmployee);
          const recipients = [...new Set(approverIds.flat())];
          await Promise.allSettled(
            recipients.map((recipientUserId) =>
              notify({
                recipientUserId,
                source: "working-outside",
                type: "warning",
                title: "Working Outside Request - Approval Required",
                message: requesterName + " submitted \"" + title.trim() + "\" for working outside on " + startDate + ". Please review the request.",
                entityId: createdTask.id,
                skipTelegram: true,
              })
            )
          );
        } catch { /* The request is already created; notification lookup is best-effort. */ }
      }

      toast(appUiText("Success"), isRequest ? appUiText("Working outside request submitted for approval.") : appUiText("Working outside task created successfully."), "success");
      navigate("/working-outside");
    } catch (error: any) {
      console.error(error);
      toast(appUiText("Error"), error?.message || appUiText("Unable to create the working outside task."), "error");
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
