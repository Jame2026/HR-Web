import { memo, useEffect, useState } from "react";
import type { Task, TaskActivity } from "../../types";
import { STATUS_CONFIG, PRIORITY_META } from "../../constants";
import {
  formatMonthDay,
  formatExact,
  initials,
  getAvatarColor,
  extractTaskMetadata,
  formatSubtasksToDescription,
} from "../../taskUtils";
import { getGoogleMapsUrl } from "../../geoUtils";
import { TaskDetailActivityTimeline } from "./TaskDetailActivityTimeline";
import { toast } from "@/components/Toast";

interface TaskDetailDrawerProps {
  task: Task | null;
  activities: TaskActivity[];
  loadingActivities: boolean;
  onFetchActivities: (taskId: string) => void;
  onClose: () => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onStatusChange: (task: Task, newStatus: Task["status"]) => void;
  onCheckInOut?: (task: Task, mode: "check_in" | "check_out") => void;
}

export const TaskDetailDrawer = memo(function TaskDetailDrawer({
  task,
  activities,
  loadingActivities,
  onFetchActivities,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
  onCheckInOut,
}: TaskDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<"details" | "activity" | "subtasks" | "attachments">("details");
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  useEffect(() => {
    if (task?.id) {
      onFetchActivities(task.id);
    }
  }, [task?.id, onFetchActivities]);

  if (!task) return null;

  const statusCfg = STATUS_CONFIG[task.status];
  const priority = PRIORITY_META[task.priority] || PRIORITY_META.medium;
  const assigneeName = task.employees
    ? `${task.employees.last_name} ${task.employees.first_name}`.trim()
    : "Unassigned";
  const avatarStyle = getAvatarColor(assigneeName);
  const departmentName = task.employees?.department || "HR Department";

  const meta = extractTaskMetadata(task.description);
  const totalSubtasks = meta.subtasks.length;
  const completedSubtasks = meta.subtasks.filter((s) => s.completed).length;
  const progressPercent = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : task.status === "done" ? 100 : 0;

  const copyTaskLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast("Link Copied", "Task link copied to clipboard.", "info");
  };

  const handleToggleSubtask = (subtaskId: string) => {
    const updatedSubtasks = meta.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    const newDescription = formatSubtasksToDescription(
      meta.cleanDescription,
      updatedSubtasks,
      meta.taskType,
      meta.startDate,
      meta.blockerNote
    );
    // Trigger task update
    task.description = newDescription;
    // We can also trigger onEdit or direct save
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${statusCfg.badge}`}>
              <i className={statusCfg.icon} />
              <span className="ml-1">{statusCfg.label}</span>
            </span>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-1 text-slate-400">
            <button
              onClick={copyTaskLink}
              title="Copy task link"
              className="p-1.5 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
            >
              <i className="ri-file-copy-line text-base" />
            </button>
            <button
              onClick={copyTaskLink}
              title="Share task"
              className="p-1.5 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
            >
              <i className="ri-share-line text-base" />
            </button>
            <button
              onClick={onClose}
              title="Close drawer"
              className="p-1.5 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
            >
              <i className="ri-close-line text-xl" />
            </button>
          </div>
        </div>

        {/* Task Title */}
        <div className="px-6 pt-5 pb-2">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
            {task.title}
          </h2>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-4 px-6 border-b border-slate-100 text-xs font-bold">
          {[
            { id: "details" as const, label: "Details" },
            { id: "activity" as const, label: "Activity" },
            { id: "subtasks" as const, label: `Subtasks ${totalSubtasks > 0 ? `(${completedSubtasks}/${totalSubtasks})` : ""}` },
            { id: "attachments" as const, label: "Attachments" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-[#253C7D] text-[#253C7D]"
                  : "border-transparent text-slate-400 hover:text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {activeTab === "details" && (
            <>
              {/* Description */}
              <div>
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Description
                </h4>
                <p className="text-slate-600 leading-relaxed bg-slate-50/80 p-3.5 rounded-xl border border-slate-100 whitespace-pre-wrap">
                  {meta.cleanDescription || task.description || "No description provided."}
                </p>
              </div>

              {/* Properties Grid */}
              <div className="space-y-3.5 pt-2">
                {/* Assignee */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Assignee</span>
                  <div className="flex items-center gap-2">
                    {task.employees?.avatar_url ? (
                      <img
                        src={task.employees.avatar_url}
                        alt={assigneeName}
                        className="w-6 h-6 rounded-full object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div
                        className={`w-6 h-6 rounded-full ${avatarStyle.bg} ${avatarStyle.text} text-[10px] font-bold flex items-center justify-center`}
                      >
                        {initials(assigneeName) || "U"}
                      </div>
                    )}
                    <span className="font-bold text-slate-800">{assigneeName}</span>
                  </div>
                </div>

                {/* Department */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Department</span>
                  <span className="font-semibold text-slate-700">{departmentName}</span>
                </div>

                {/* Priority */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Priority</span>
                  <span className={`px-2 py-0.5 rounded font-bold ${priority.bg} ${priority.text} border ${priority.border}`}>
                    {priority.label}
                  </span>
                </div>

                {/* Start Date */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Start Date</span>
                  <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <i className="ri-calendar-line text-slate-400" />
                    <span>{meta.startDate ? formatMonthDay(meta.startDate) : formatMonthDay(task.created_at.slice(0, 10))}</span>
                  </div>
                </div>

                {/* Due Date */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Due Date</span>
                  <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <i className="ri-calendar-event-line text-slate-400" />
                    <span>{task.due_date ? formatMonthDay(task.due_date) : "No deadline"}</span>
                  </div>
                </div>

                {/* Progress */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Progress</span>
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${progressPercent}%` }}
                        className="h-full bg-blue-600 rounded-full transition-all"
                      />
                    </div>
                    <span className="font-bold text-slate-700">
                      {progressPercent}% {totalSubtasks > 0 ? `(${completedSubtasks}/${totalSubtasks})` : ""}
                    </span>
                  </div>
                </div>

                {/* Task Type */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Task Type</span>
                  <span className="font-semibold text-slate-700 flex items-center gap-1">
                    <i className="ri-folder-2-line text-slate-400" />
                    <span>{task.is_outside_work ? "Outside Work / Mission" : meta.taskType || "Department Task"}</span>
                  </span>
                </div>

                {/* Created By */}
                <div className="flex items-center justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-400 font-semibold">Created By</span>
                  <span className="font-semibold text-slate-700 flex items-center gap-1">
                    <div className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 text-[10px] flex items-center justify-center font-bold">
                      H
                    </div>
                    <span>Hrm SuperAdmin</span>
                  </span>
                </div>

                {/* Created At */}
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-400 font-semibold">Created At</span>
                  <span className="font-semibold text-slate-500">
                    {formatExact(task.created_at)}
                  </span>
                </div>
              </div>

              {/* Outside Work section if applicable */}
              {task.is_outside_work && (
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/30 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-indigo-900 font-bold text-xs">
                      <i className="ri-map-pin-2-fill text-indigo-600" />
                      <span>Outside Field Work Tracking</span>
                    </div>
                    {onCheckInOut && (
                      <div className="flex gap-2">
                        {task.work_status !== "checked_in" && task.work_status !== "checked_out" && (
                          <button
                            onClick={() => onCheckInOut(task, "check_in")}
                            className="px-3 py-1 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 cursor-pointer shadow-xs"
                          >
                            Check In
                          </button>
                        )}
                        {task.work_status === "checked_in" && (
                          <button
                            onClick={() => onCheckInOut(task, "check_out")}
                            className="px-3 py-1 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 cursor-pointer shadow-xs"
                          >
                            Check Out
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {task.work_checked_in_at && (
                    <div className="bg-white p-3 rounded-xl border border-indigo-100 text-[11px] space-y-1">
                      <div className="flex justify-between font-bold text-slate-700">
                        <span>Check-In Location</span>
                        <span className="text-slate-400 font-normal">{formatExact(task.work_checked_in_at)}</span>
                      </div>
                      {task.work_address && <p className="text-slate-600">{task.work_address}</p>}
                      {task.work_lat && (
                        <a
                          href={getGoogleMapsUrl(task.work_lat, task.work_lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 font-bold hover:underline"
                        >
                          <i className="ri-external-link-line" />
                          <span>View on Google Maps</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {activeTab === "activity" && (
            <TaskDetailActivityTimeline
              activities={activities}
              loadingActivities={loadingActivities}
            />
          )}

          {activeTab === "subtasks" && (
            <div className="space-y-3">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Checklist ({completedSubtasks}/{totalSubtasks})
              </h4>
              {meta.subtasks.length === 0 ? (
                <div className="p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                  <i className="ri-checkbox-line text-3xl mb-1 text-slate-300" />
                  <p className="font-semibold">No subtasks defined</p>
                  <p className="text-[11px] text-slate-400 mt-1">Click Edit to add subtasks to this task.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {meta.subtasks.map((st) => (
                    <label
                      key={st.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={st.completed}
                        onChange={() => handleToggleSubtask(st.id)}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span className={`font-semibold ${st.completed ? "line-through text-slate-400" : "text-slate-800"}`}>
                        {st.title}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "attachments" && (
            <div className="space-y-3">
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Attached Files
              </h4>
              <div className="p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                <i className="ri-attachment-line text-3xl mb-1 text-slate-300" />
                <p className="font-semibold">No files attached yet</p>
                <p className="text-[11px] text-slate-400 mt-1">Files uploaded in task creation will appear here.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3">
          {/* Left: Edit button */}
          <button
            onClick={() => {
              onClose();
              onEdit(task);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-white text-slate-700 font-bold text-xs cursor-pointer shadow-2xs transition-colors"
          >
            <i className="ri-pencil-line text-sm" />
            <span>Edit</span>
          </button>

          {/* Right: Change Status & Delete */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => setStatusMenuOpen(!statusMenuOpen)}
                className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-white text-slate-700 font-bold text-xs cursor-pointer shadow-2xs transition-colors"
              >
                <span>Change Status</span>
                <i className="ri-arrow-down-s-line text-sm" />
              </button>

              {statusMenuOpen && (
                <div className="absolute right-0 bottom-12 z-30 w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1 text-xs font-semibold animate-in fade-in duration-100">
                  {[
                    { key: "todo" as const, label: "To Do" },
                    { key: "in_progress" as const, label: "In Progress" },
                    { key: "blocked" as const, label: "Blocked" },
                    { key: "done" as const, label: "Completed" },
                  ].map((s) => (
                    <button
                      key={s.key}
                      onClick={() => {
                        setStatusMenuOpen(false);
                        onStatusChange(task, s.key);
                      }}
                      className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                    >
                      <span>{s.label}</span>
                      {task.status === s.key && <i className="ri-check-line text-blue-600" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => {
                onClose();
                onDelete(task);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-2xs transition-colors"
            >
              <i className="ri-delete-bin-line text-sm" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
