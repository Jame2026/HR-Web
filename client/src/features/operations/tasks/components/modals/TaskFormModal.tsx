import { memo, useState, useEffect } from "react";
import type { Task, FormState, Employee, SubtaskItem } from "../../types";
import {
  extractTaskMetadata,
  formatSubtasksToDescription,
  initials,
  getAvatarColor,
} from "../../taskUtils";
import { TaskOutsideWorkSection } from "./TaskOutsideWorkSection";
import type { LocationData } from "./TaskOutsideWorkMissionForm";

interface TaskFormModalProps {
  editingTask: Task | null;
  employees: Employee[];
  currentEmployeeId?: string | null;
  saving: boolean;
  onSave: (
    form: FormState & {
      work_address?: string | null;
      work_lat?: number | null;
      work_lng?: number | null;
      work_accuracy_m?: number | null;
    },
    editId?: string
  ) => void;
  onClose: () => void;
  defaultOutsideWork?: boolean;
}

export const TaskFormModal = memo(function TaskFormModal({
  editingTask,
  employees,
  currentEmployeeId,
  saving,
  onSave,
  onClose,
  defaultOutsideWork = false,
}: TaskFormModalProps) {
  const isEditing = Boolean(editingTask);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [taskType, setTaskType] = useState<string>("Department Task");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [department, setDepartment] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [showAddSubtask, setShowAddSubtask] = useState(false);
  const [isOutsideWork, setIsOutsideWork] = useState(false);
  const [owLocation, setOwLocation] = useState<LocationData | null>(null);

  // Initialize form state
  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title);
      const meta = extractTaskMetadata(editingTask.description);
      setDescription(meta.cleanDescription);
      setTaskType(editingTask.is_outside_work ? "Outside Work / Mission" : meta.taskType || "Department Task");
      setPriority(editingTask.priority || "medium");
      setAssigneeId(editingTask.assigned_to || "");
      setStartDate(meta.startDate || editingTask.created_at.slice(0, 10));
      setDueDate(editingTask.due_date || "");
      setSubtasks(meta.subtasks);
      setIsOutsideWork(Boolean(editingTask.is_outside_work));

      const emp = employees.find((e) => e.id === editingTask.assigned_to);
      setDepartment(emp?.department || editingTask.employees?.department || "HR Department");

      if (editingTask.work_address) {
        setOwLocation({
          lat: Number(editingTask.work_lat) || 0,
          lng: Number(editingTask.work_lng) || 0,
          accuracy: editingTask.work_accuracy_m || undefined,
          address: editingTask.work_address,
        });
      }
    } else {
      setTitle("");
      setDescription("");
      setPriority("high");
      const defaultEmp = employees[0]?.id || currentEmployeeId || "";
      setAssigneeId(defaultEmp);
      const emp = employees.find((e) => e.id === defaultEmp);
      setDepartment(emp?.department || "HR Department");
      const today = new Date().toISOString().slice(0, 10);
      setStartDate(today);
      setDueDate(today);
      setSubtasks([]);
      setIsOutsideWork(defaultOutsideWork);
      setTaskType(defaultOutsideWork ? "Outside Work / Mission" : "Department Task");
    }
  }, [editingTask, employees, currentEmployeeId, defaultOutsideWork]);

  // Update department when assignee changes
  const handleAssigneeChange = (id: string) => {
    setAssigneeId(id);
    const emp = employees.find((e) => e.id === id);
    if (emp?.department) {
      setDepartment(emp.department);
    }
  };

  const handleTaskTypeChange = (type: string) => {
    setTaskType(type);
    setIsOutsideWork(type === "Outside Work / Mission");
  };

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    setSubtasks([
      ...subtasks,
      {
        id: `st-${Date.now()}`,
        title: newSubtaskTitle.trim(),
        completed: false,
      },
    ]);
    setNewSubtaskTitle("");
    setShowAddSubtask(false);
  };

  const handleRemoveSubtask = (id: string) => {
    setSubtasks(subtasks.filter((s) => s.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !assigneeId) return;

    const fullDescription = formatSubtasksToDescription(
      description,
      subtasks,
      taskType,
      startDate
    );

    onSave(
      {
        title: title.trim(),
        description: fullDescription,
        assigned_to: assigneeId,
        status: editingTask?.status || "todo",
        priority,
        due_date: dueDate,
        start_date: startDate,
        task_type: taskType,
        department,
        subtasks,
        is_outside_work: isOutsideWork,
        work_address: isOutsideWork ? owLocation?.address || null : null,
        work_lat: isOutsideWork ? owLocation?.lat || null : null,
        work_lng: isOutsideWork ? owLocation?.lng || null : null,
        work_accuracy_m: isOutsideWork ? owLocation?.accuracy || null : null,
      },
      editingTask?.id
    );
  };

  const selectedEmployee = employees.find((e) => e.id === assigneeId);
  const assigneeName = selectedEmployee
    ? `${selectedEmployee.last_name} ${selectedEmployee.first_name}`.trim()
    : "Select Assignee";
  const avatarStyle = getAvatarColor(assigneeName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/45 backdrop-blur-xs animate-in fade-in duration-100 overflow-y-auto"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-white p-6 sm:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-150 border border-slate-100 transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-900 tracking-tight">
            {isEditing ? "Edit Task" : "Create New Task"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-xl" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold">
          {/* Task Title */}
          <div>
            <label className="text-slate-600 font-bold block mb-1">
              Task Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Prepare monthly HR report"
              className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D] transition-colors"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-slate-600 font-bold block mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Collect department attendance and leave summaries for monthly report."
              className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D] transition-colors resize-none"
            />
          </div>

          {/* Task Type & Priority (2 Columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-slate-600 font-bold block mb-1">
                Task Type
              </label>
              <select
                value={taskType}
                onChange={(e) => handleTaskTypeChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D] cursor-pointer"
              >
                <option value="Department Task">Department Task</option>
                <option value="General Task">General Task</option>
                <option value="Project Task">Project Task</option>
                <option value="Outside Work / Mission">Outside Work / Mission</option>
              </select>
            </div>

            <div>
              <label className="text-slate-600 font-bold block mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Task["priority"])}
                className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D] cursor-pointer"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          {/* Assignee */}
          <div>
            <label className="text-slate-600 font-bold block mb-1">
              Assignee <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                value={assigneeId}
                onChange={(e) => handleAssigneeChange(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D] cursor-pointer"
              >
                <option value="" disabled>Select Assignee...</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.last_name} {e.first_name} ({e.department || "General"})
                  </option>
                ))}
              </select>
              <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                {selectedEmployee?.avatar_url ? (
                  <img
                    src={selectedEmployee.avatar_url}
                    alt=""
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <div
                    className={`w-5 h-5 rounded-full ${avatarStyle.bg} ${avatarStyle.text} text-[9px] font-bold flex items-center justify-center`}
                  >
                    {initials(assigneeName) || "U"}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Department */}
          <div>
            <label className="text-slate-600 font-bold block mb-1">
              Department <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. HR Department"
              className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D]"
            />
          </div>

          {/* Start Date & Due Date (2 Columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-slate-600 font-bold block mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D]"
              />
            </div>

            <div>
              <label className="text-slate-600 font-bold block mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200/90 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-[#253C7D]"
              />
            </div>
          </div>

          {/* Outside Work Toggle & Location Section */}
          <div className="pt-1">
            <TaskOutsideWorkSection
              isOutsideWork={isOutsideWork}
              setIsOutsideWork={(val) => {
                setIsOutsideWork(val);
                if (val) {
                  setTaskType("Outside Work / Mission");
                } else if (taskType === "Outside Work / Mission") {
                  setTaskType("Department Task");
                }
              }}
              location={owLocation}
              setLocation={setOwLocation}
            />
          </div>

          {/* Attachments Upload Zone */}
          <div>
            <label className="text-slate-600 font-bold block mb-1">
              Attachments
            </label>
            <div className="border-2 border-dashed border-slate-200 rounded-2xl p-5 text-center hover:border-slate-300 transition-colors bg-slate-50/40 cursor-pointer">
              <i className="ri-attachment-line text-2xl text-slate-400 mb-1" />
              <p className="text-xs font-bold text-slate-700">Click to upload files</p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                PDF, DOC, DOCX, XLS, XLSX, JPG, PNG (Max 10MB)
              </p>
            </div>
          </div>

          {/* Subtasks */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-slate-600 font-bold">
                Subtasks ({subtasks.length})
              </label>
              <button
                type="button"
                onClick={() => setShowAddSubtask(!showAddSubtask)}
                className="text-xs font-bold text-[#253C7D] hover:underline cursor-pointer flex items-center gap-1"
              >
                <i className="ri-add-line" />
                <span>Add subtask</span>
              </button>
            </div>

            {/* List of current subtasks */}
            {subtasks.length > 0 && (
              <div className="space-y-1.5 mb-2">
                {subtasks.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <span className="text-xs text-slate-700">{st.title}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubtask(st.id)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer p-1"
                    >
                      <i className="ri-close-line text-sm" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add subtask input box */}
            {showAddSubtask && (
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddSubtask())}
                  placeholder="Enter subtask title..."
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#253C7D]"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  className="px-3 py-2 bg-[#253C7D] text-white rounded-xl text-xs font-bold hover:bg-[#1E3064] cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim() || !assigneeId}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#253C7D] hover:bg-[#1E3064] text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50 transition-all active:scale-98"
            >
              {saving && <i className="ri-loader-4-line animate-spin text-sm" />}
              <span>{saving ? "Saving..." : isEditing ? "Save Changes" : "Create Task"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
